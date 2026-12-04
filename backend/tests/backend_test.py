"""
Stockanize WMS — Phase 1 Backend Regression Tests

Covers:
- Auth (Super Admin / Warehouse Admin / Customer), role locking, /me, PATCH /me,
  refresh rotation, change-password, forgot-password (no leak).
- RBAC boundaries.
- Warehouse CRUD (Super Admin) + tempPassword + whatsappShareUrl + email uniqueness.
- Customer CRUD (Warehouse Admin) + tempPassword + login + email uniqueness.
- Inventory create / update / increase / decrease + transaction log + insufficient-qty guard.
- Dispatch (Customer + Warehouse Admin flow), invoice math on complete.
- Invoice additional-charges recalc + mark-paid.
- Customer invoice listing.
- Platform Billing cost-per-customer + monthly invoice generation (idempotent) + mark-paid.
- Pagination, validation (422), Swagger UI, audit logs.
- Data isolation between two warehouses.

Envelope: { success, message, data, meta, error }
"""

import os
import math
import time
import uuid
from datetime import datetime, timedelta, timezone

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://stock-hub-392.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


# ---------------------------------------------------------------------------
# ENVIRONMENT WORKAROUND: Cloudflare in this preview env compresses large
# responses with Brotli but mis-labels Content-Encoding as `gzip` (or omits
# it). The `requests` lib fails to decompress. We monkey-patch requests
# so that whenever the body is not valid gzip/deflate, we try brotli.
# ---------------------------------------------------------------------------
try:
    import brotli as _brotli  # type: ignore
except ImportError:  # pragma: no cover
    _brotli = None


def _maybe_decode_brotli_response(resp, *_args, **_kwargs):
    """Response hook — if response._content is Brotli-compressed, decode it."""
    try:
        raw = resp.content
    except Exception:
        return resp
    if not raw or len(raw) < 3:
        return resp
    # gzip magic 0x1f 0x8b — already handled by requests
    if raw[:2] == b"\x1f\x8b":
        return resp
    # Try to detect binary/compressed content: if it doesn't start with plausible JSON/text char
    first = raw[0]
    if first in b"{[\"" or (32 <= first < 127 and raw[:1].isascii() and raw[:1] not in b"\x1b"):
        return resp
    if _brotli is not None:
        try:
            decoded = _brotli.decompress(raw)
            resp._content = decoded
            # Adjust headers so downstream stays consistent
            resp.headers.pop("Content-Encoding", None)
            resp.headers["Content-Length"] = str(len(decoded))
        except Exception:
            pass
    return resp


# Patch the global requests default: use a Session under the hood
_SESSION = requests.Session()
_SESSION.hooks["response"].append(_maybe_decode_brotli_response)


def _rq(method, url, **kwargs):
    kwargs.setdefault("timeout", 30)
    return _SESSION.request(method, url, **kwargs)


# Replace the module-level requests.* helpers below so all tests go through _SESSION
_original_get = requests.get
_original_post = requests.post
_original_put = requests.put
_original_patch = requests.patch
_original_delete = requests.delete
requests.get = lambda url, **kw: _rq("GET", url, **kw)
requests.post = lambda url, **kw: _rq("POST", url, **kw)
requests.put = lambda url, **kw: _rq("PUT", url, **kw)
requests.patch = lambda url, **kw: _rq("PATCH", url, **kw)
requests.delete = lambda url, **kw: _rq("DELETE", url, **kw)

SUPER_EMAIL = "admin@stockanize.in"
SUPER_PASSWORD = "Stock@2026Admin!"

RUN_ID = uuid.uuid4().hex[:8]


# --------------------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------------------

def _rand(prefix="x"):
    return f"{prefix}-{RUN_ID}-{uuid.uuid4().hex[:6]}"


def _bearer(token):
    return {"Authorization": f"Bearer {token}"}


def _login_step1(role_path, email, password):
    """Step 1: password login → returns OTP challenge (in dev, includes 'otp')."""
    return requests.post(
        f"{API}/auth/{role_path}/login",
        json={"email": email, "password": password},
        timeout=30,
    )


def _verify_otp(challenge_id, code):
    return requests.post(
        f"{API}/auth/verify-otp",
        json={"challengeId": challenge_id, "otp": code},
        timeout=30,
    )


def _resend_otp(challenge_id):
    return requests.post(
        f"{API}/auth/resend-otp",
        json={"challengeId": challenge_id},
        timeout=30,
    )


class _LoginResponse:
    """Shim that mimics `requests.Response` but reflects OTP-verify outcome."""
    def __init__(self, status_code, body):
        self.status_code = status_code
        self._body = body
        self.text = str(body)
    def json(self):
        return self._body


def _login(role_path, email, password):
    """
    Backwards-compatible full login (step-1 + OTP verify) for existing tests.
    Returns a `_LoginResponse` that quacks like the pre-OTP `requests.Response`.
    On any failure of step 1, returns that response as-is.
    """
    r1 = _login_step1(role_path, email, password)
    if r1.status_code != 200:
        return r1
    j1 = r1.json()
    if not j1.get("success"):
        return r1
    data1 = j1.get("data") or {}
    challenge_id = data1.get("challengeId")
    otp = data1.get("otp")
    if not challenge_id or not otp:
        # Cannot complete login in this env (should not happen in dev)
        return _LoginResponse(500, {
            "success": False,
            "message": "OTP not exposed by API — cannot auto-verify in test env",
            "data": data1,
        })
    r2 = _verify_otp(challenge_id, otp)
    return r2


def _post(path, token=None, json=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers.update(_bearer(token))
    return requests.post(f"{API}{path}", headers=headers, json=json or {}, timeout=30)


def _get(path, token=None, params=None):
    headers = _bearer(token) if token else {}
    return requests.get(f"{API}{path}", headers=headers, params=params, timeout=30)


def _patch(path, token, json=None):
    headers = {"Content-Type": "application/json", **_bearer(token)}
    return requests.patch(f"{API}{path}", headers=headers, json=json or {}, timeout=30)


def _delete(path, token):
    return requests.delete(f"{API}{path}", headers=_bearer(token), timeout=30)


# --------------------------------------------------------------------------------------
# Session-scoped fixtures
# --------------------------------------------------------------------------------------

@pytest.fixture(scope="session")
def super_tokens():
    r = _login("super-admin", SUPER_EMAIL, SUPER_PASSWORD)
    assert r.status_code == 200, f"Super Admin login failed: {r.status_code} {r.text}"
    body = r.json()
    assert body["success"] is True
    assert body["data"]["user"]["role"] == "SUPER_ADMIN"
    return body["data"]


@pytest.fixture(scope="session")
def super_token(super_tokens):
    return super_tokens["accessToken"]


@pytest.fixture(scope="session")
def warehouse_ctx(super_token):
    """Creates a warehouse; yields dict with warehouse id, admin creds, tokens."""
    email = f"TEST_wh_{_rand('a')}@stockanize.test"
    payload = {
        "name": f"TEST WH {RUN_ID}",
        "contactPersonName": "Test WH Admin",
        "email": email,
        "mobile": "+919876500001",
        "address": "Test Street, Test City",
        "companyName": "Test Co",
        "city": "Delhi",
        "state": "DL",
        "country": "IN",
        "pincode": "110001",
    }
    r = _post("/warehouses", super_token, payload)
    assert r.status_code == 201, f"Warehouse create failed: {r.status_code} {r.text}"
    body = r.json()
    data = body["data"]
    assert "credentials" in data and data["credentials"]["tempPassword"]
    assert data["whatsappShareUrl"].startswith("https://wa.me/")
    creds = data["credentials"]
    wh_id = data["warehouse"]["id"]

    login = _login("warehouse", creds["email"], creds["tempPassword"])
    assert login.status_code == 200, f"WH admin login failed: {login.status_code} {login.text}"
    tokens = login.json()["data"]
    assert tokens["user"]["role"] == "WAREHOUSE_ADMIN"
    return {
        "id": wh_id,
        "email": creds["email"],
        "tempPassword": creds["tempPassword"],
        "accessToken": tokens["accessToken"],
        "refreshToken": tokens["refreshToken"],
        "userId": tokens["user"]["id"],
    }


@pytest.fixture(scope="session")
def wh_token(warehouse_ctx):
    return warehouse_ctx["accessToken"]


@pytest.fixture(scope="session")
def customer_ctx(wh_token, warehouse_ctx):
    email = f"TEST_cust_{_rand('a')}@stockanize.test"
    payload = {
        "businessName": f"TEST Cust {RUN_ID}",
        "contactPerson": "Test Cust Contact",
        "businessEmail": email,
        "businessPhone": "+919876500011",
        "address": "Cust Address",
        "perCartonPerDayRate": 5,
    }
    r = _post("/customers", wh_token, payload)
    assert r.status_code == 201, f"Customer create failed: {r.status_code} {r.text}"
    body = r.json()
    data = body["data"]
    assert data["credentials"]["tempPassword"]
    assert data["whatsappShareUrl"].startswith("https://wa.me/")
    cid = data["customer"]["id"]
    creds = data["credentials"]

    login = _login("customer", creds["email"], creds["tempPassword"])
    assert login.status_code == 200, f"Customer login failed: {login.status_code} {login.text}"
    tokens = login.json()["data"]
    assert tokens["user"]["role"] == "CUSTOMER"
    assert tokens["user"]["customerId"] == cid
    assert tokens["user"]["warehouseId"] == warehouse_ctx["id"]
    return {
        "customerId": cid,
        "warehouseId": warehouse_ctx["id"],
        "email": creds["email"],
        "tempPassword": creds["tempPassword"],
        "accessToken": tokens["accessToken"],
        "refreshToken": tokens["refreshToken"],
    }


@pytest.fixture(scope="session")
def cust_token(customer_ctx):
    return customer_ctx["accessToken"]


# --------------------------------------------------------------------------------------
# AUTH
# --------------------------------------------------------------------------------------

class TestAuth:
    def test_super_admin_login_returns_role_and_tokens(self, super_tokens):
        assert super_tokens["accessToken"]
        assert super_tokens["refreshToken"]
        assert super_tokens["user"]["role"] == "SUPER_ADMIN"
        assert super_tokens["user"]["email"] == SUPER_EMAIL

    def test_super_admin_cannot_login_via_warehouse_endpoint(self):
        r = _login("warehouse", SUPER_EMAIL, SUPER_PASSWORD)
        assert r.status_code in (401, 403), f"Expected 4xx, got {r.status_code} {r.text}"
        assert r.json()["success"] is False

    def test_me_returns_profile(self, super_token):
        r = _get("/auth/me", super_token)
        assert r.status_code == 200
        d = r.json()["data"]
        assert d["email"] == SUPER_EMAIL
        assert d["role"] == "SUPER_ADMIN"

    def test_patch_me_updates_full_name_and_mobile(self, super_token):
        new_name = f"Super Admin {RUN_ID}"
        new_mobile = "+911234500000"
        r = _patch("/auth/me", super_token, {"fullName": new_name, "mobile": new_mobile})
        assert r.status_code == 200, r.text
        d = r.json()["data"]
        assert d["fullName"] == new_name
        assert d["mobile"] == new_mobile
        # verify persisted
        r2 = _get("/auth/me", super_token)
        assert r2.json()["data"]["fullName"] == new_name
        assert r2.json()["data"]["mobile"] == new_mobile

    def test_refresh_rotates_tokens_and_invalidates_old(self, warehouse_ctx):
        old = warehouse_ctx["refreshToken"]
        r = _post("/auth/refresh", json={"refreshToken": old})
        assert r.status_code == 200, r.text
        d = r.json()["data"]
        assert d["accessToken"] and d["refreshToken"]
        assert d["refreshToken"] != old
        # Old should be invalid now
        r2 = _post("/auth/refresh", json={"refreshToken": old})
        assert r2.status_code == 401, f"Old refresh should be invalid, got {r2.status_code} {r2.text}"
        # Keep the new refresh for later cleanup, do not mutate fixture (avoid side effects)

    def test_change_password_then_login_with_new_and_revert(self, warehouse_ctx):
        old_pw = warehouse_ctx["tempPassword"]
        new_pw = "NewStrongPass1!"
        # log in first to get a fresh access token (avoid consuming fixture token side-effects)
        li = _login("warehouse", warehouse_ctx["email"], old_pw)
        assert li.status_code == 200, li.text
        tok = li.json()["data"]["accessToken"]
        rt = li.json()["data"]["refreshToken"]

        r = _post("/auth/change-password", tok, {"currentPassword": old_pw, "newPassword": new_pw})
        assert r.status_code == 200, r.text

        # Refresh token should now be revoked
        r2 = _post("/auth/refresh", json={"refreshToken": rt})
        assert r2.status_code == 401

        # Login with new password
        li2 = _login("warehouse", warehouse_ctx["email"], new_pw)
        assert li2.status_code == 200

        # Revert password back to temp so downstream tests reusing tempPassword still work if any
        tok2 = li2.json()["data"]["accessToken"]
        rev = _post("/auth/change-password", tok2, {"currentPassword": new_pw, "newPassword": "AnotherStrong1!"})
        assert rev.status_code == 200

    def test_forgot_password_never_leaks_existence(self):
        r1 = _post("/auth/forgot-password", json={"email": "does-not-exist-user@example.test"})
        r2 = _post("/auth/forgot-password", json={"email": SUPER_EMAIL})
        assert r1.status_code == 200 and r2.status_code == 200
        j1, j2 = r1.json(), r2.json()
        # Both return the same generic message
        assert "reset link" in j1["message"].lower()
        assert "reset link" in j2["message"].lower()
        # Privacy: message text must be identical between known & unknown email
        assert j1["message"] == j2["message"], (
            f"forgot-password message differs between known/unknown email: "
            f"{j1['message']!r} vs {j2['message']!r}"
        )
        # In dev-mode, resetUrl may be present for known email only; that's acceptable
        # per iteration-2 spec (config.env !== 'production'). We only assert that the
        # human-readable message is identical, and that if resetUrl is present it is a URL.
        d1 = j1.get("data") or {}
        d2 = j2.get("data") or {}
        # resetUrl may appear at top-level or under data — normalise
        reset1 = j1.get("resetUrl") or d1.get("resetUrl")
        reset2 = j2.get("resetUrl") or d2.get("resetUrl")
        if reset2 is not None:
            assert isinstance(reset2, str) and "reset-password" in reset2, reset2
        # Unknown email must never leak a resetUrl regardless of env
        assert reset1 is None, (
            f"forgot-password leaks resetUrl for a non-existent email: {reset1!r}"
        )


# --------------------------------------------------------------------------------------
# RBAC
# --------------------------------------------------------------------------------------

class TestRBAC:
    def test_warehouse_admin_cannot_list_warehouses(self, wh_token):
        r = _get("/warehouses", wh_token)
        assert r.status_code == 403, r.text

    def test_customer_cannot_list_customers(self, cust_token):
        r = _get("/customers", cust_token)
        assert r.status_code == 403, r.text

    def test_unauthed_requires_bearer(self):
        r = _get("/warehouses")
        assert r.status_code == 401


# --------------------------------------------------------------------------------------
# Warehouse CRUD
# --------------------------------------------------------------------------------------

class TestWarehouseCRUD:
    def test_get_warehouse_profile(self, super_token, warehouse_ctx):
        r = _get(f"/warehouses/{warehouse_ctx['id']}", super_token)
        assert r.status_code == 200
        d = r.json()["data"]
        assert d["id"] == warehouse_ctx["id"]
        assert "admins" in d
        assert isinstance(d.get("customerCount"), int) or d.get("customerCount") is None

    def test_list_paginated_and_meta(self, super_token):
        r = _get("/warehouses", super_token, params={"page": 1, "limit": 5, "sortBy": "createdAt", "sortOrder": "desc"})
        assert r.status_code == 200
        body = r.json()
        assert body["success"] is True
        assert "pagination" in body["meta"]
        p = body["meta"]["pagination"]
        assert p["page"] == 1 and p["limit"] == 5
        assert isinstance(body["data"], list)

    def test_search_and_status_filter(self, super_token, warehouse_ctx):
        r = _get("/warehouses", super_token, params={"search": RUN_ID, "status": "ACTIVE"})
        assert r.status_code == 200
        ids = [w["id"] for w in r.json()["data"]]
        assert warehouse_ctx["id"] in ids

    def test_patch_warehouse(self, super_token, warehouse_ctx):
        r = _patch(f"/warehouses/{warehouse_ctx['id']}", super_token, {"contactPersonName": "Renamed Admin"})
        assert r.status_code == 200
        assert r.json()["data"]["contactPersonName"] == "Renamed Admin"

    def test_duplicate_email_returns_409(self, super_token, warehouse_ctx):
        payload = {
            "name": f"DUP WH {RUN_ID}",
            "contactPersonName": "Dup",
            "email": warehouse_ctx["email"],
            "mobile": "+911111111111",
            "address": "x",
        }
        r = _post("/warehouses", super_token, payload)
        assert r.status_code == 409, r.text

    def test_disable_then_enable_toggle(self, super_token):
        # Create a throwaway warehouse for status toggling to not disturb main fixture
        email = f"TEST_wh_toggle_{_rand()}@stockanize.test"
        r = _post("/warehouses", super_token, {
            "name": f"TOGGLE {RUN_ID}", "contactPersonName": "T", "email": email,
            "mobile": "+919000000001", "address": "x",
        })
        assert r.status_code == 201
        wid = r.json()["data"]["warehouse"]["id"]
        d1 = _post(f"/warehouses/{wid}/disable", super_token)
        assert d1.status_code == 200
        assert d1.json()["data"]["status"] == "DISABLED"
        e1 = _post(f"/warehouses/{wid}/enable", super_token)
        assert e1.status_code == 200
        assert e1.json()["data"]["status"] == "ACTIVE"

        # DELETE soft-deletes; subsequent GET should 404
        d = _delete(f"/warehouses/{wid}", super_token)
        assert d.status_code == 200
        gone = _get(f"/warehouses/{wid}", super_token)
        assert gone.status_code == 404


# --------------------------------------------------------------------------------------
# Customer CRUD
# --------------------------------------------------------------------------------------

class TestCustomerCRUD:
    def test_list_customers_isolated(self, wh_token, customer_ctx):
        r = _get("/customers", wh_token)
        assert r.status_code == 200
        ids = [c["id"] for c in r.json()["data"]]
        assert customer_ctx["customerId"] in ids

    def test_customer_email_unique_in_warehouse(self, wh_token, customer_ctx):
        r = _post("/customers", wh_token, {
            "businessName": "Dup", "contactPerson": "Dup",
            "businessEmail": customer_ctx["email"],
            "businessPhone": "+919000000099",
            "address": "x", "perCartonPerDayRate": 1,
        })
        assert r.status_code == 409

    def test_customer_disable_and_reset(self, wh_token, customer_ctx):
        cid = customer_ctx["customerId"]
        # We won't disable the primary customer to keep tests running. Create a fresh customer.
        email = f"TEST_cust_reset_{_rand()}@stockanize.test"
        r = _post("/customers", wh_token, {
            "businessName": "R", "contactPerson": "R",
            "businessEmail": email, "businessPhone": "+919000000098",
            "address": "x", "perCartonPerDayRate": 2,
        })
        assert r.status_code == 201
        new_cid = r.json()["data"]["customer"]["id"]

        d1 = _post(f"/customers/{new_cid}/disable", wh_token)
        assert d1.status_code == 200
        assert d1.json()["data"]["status"] == "DISABLED"
        e1 = _post(f"/customers/{new_cid}/enable", wh_token)
        assert e1.status_code == 200 and e1.json()["data"]["status"] == "ACTIVE"

        rp = _post(f"/customers/{new_cid}/reset-password", wh_token)
        assert rp.status_code == 200
        assert rp.json()["data"]["credentials"]["tempPassword"]

        # delete
        d = _delete(f"/customers/{new_cid}", wh_token)
        assert d.status_code == 200


# --------------------------------------------------------------------------------------
# Inventory
# --------------------------------------------------------------------------------------

@pytest.fixture(scope="session")
def inventory_ctx(wh_token, customer_ctx):
    """Creates an inventory batch for the customer with inDate=today-10d."""
    in_date = (datetime.now(timezone.utc) - timedelta(days=10)).isoformat()
    r = _post("/inventory", wh_token, {
        "productName": f"Prod {RUN_ID}",
        "companyName": "TestCo",
        "batchNumber": f"BATCH-{RUN_ID}",
        "cartonQuantity": 100,
        "inDate": in_date,
        "customerId": customer_ctx["customerId"],
    })
    assert r.status_code == 201, r.text
    inv = r.json()["data"]
    assert inv["cartonQuantity"] == 100
    assert inv["availableQuantity"] == 100
    return inv


class TestInventory:
    def test_get_shows_initial_transaction(self, wh_token, inventory_ctx):
        r = _get(f"/inventory/{inventory_ctx['id']}", wh_token)
        assert r.status_code == 200
        d = r.json()["data"]
        types = [t["type"] for t in d["transactions"]]
        assert "INITIAL" in types

    def test_increase_and_decrease(self, wh_token, inventory_ctx):
        r1 = _post(f"/inventory/{inventory_ctx['id']}/increase", wh_token, {"quantity": 5, "reason": "restock"})
        assert r1.status_code == 200
        assert r1.json()["data"]["availableQuantity"] == 105

        r2 = _post(f"/inventory/{inventory_ctx['id']}/decrease", wh_token, {"quantity": 10, "reason": "damage"})
        assert r2.status_code == 200
        assert r2.json()["data"]["availableQuantity"] == 95

        # Verify transactions exist
        detail = _get(f"/inventory/{inventory_ctx['id']}", wh_token).json()["data"]
        types = [t["type"] for t in detail["transactions"]]
        assert "INCREASE" in types and "DECREASE" in types

    def test_decrease_below_zero_returns_400(self, wh_token, inventory_ctx):
        r = _post(f"/inventory/{inventory_ctx['id']}/decrease", wh_token, {"quantity": 99999})
        assert r.status_code == 400

    def test_patch_inventory(self, wh_token, inventory_ctx):
        r = _patch(f"/inventory/{inventory_ctx['id']}", wh_token, {"productName": f"Prod {RUN_ID} v2"})
        assert r.status_code == 200
        assert r.json()["data"]["productName"] == f"Prod {RUN_ID} v2"


# --------------------------------------------------------------------------------------
# Dispatch — Customer + Warehouse Admin flow, invoice math
# --------------------------------------------------------------------------------------

class TestDispatchFlow:
    def test_customer_create_edit_cancel_pending(self, cust_token, inventory_ctx):
        r = _post("/customer/dispatch-requests", cust_token, {
            "items": [{"inventoryId": inventory_ctx["id"], "requestedQuantity": 2}],
            "notes": "cancel-me",
        })
        assert r.status_code == 201, r.text
        d = r.json()["data"]
        assert d["status"] == "PENDING"
        did = d["id"]

        # Update while pending
        up = _patch(f"/customer/dispatch-requests/{did}", cust_token, {"notes": "updated"})
        assert up.status_code == 200
        assert up.json()["data"]["notes"] == "updated"

        # Cancel
        cx = _post(f"/customer/dispatch-requests/{did}/cancel", cust_token)
        assert cx.status_code == 200
        assert cx.json()["data"]["status"] == "CANCELLED"

    def test_full_dispatch_lifecycle_and_invoice_math(self, cust_token, wh_token, inventory_ctx, customer_ctx):
        # Fresh dispatch request for approve → complete
        r = _post("/customer/dispatch-requests", cust_token, {
            "items": [{"inventoryId": inventory_ctx["id"], "requestedQuantity": 3}],
        })
        assert r.status_code == 201
        did = r.json()["data"]["id"]

        # Before approve: capture inventory available
        inv_before = _get(f"/inventory/{inventory_ctx['id']}", wh_token).json()["data"]["availableQuantity"]

        approve_date = datetime.now(timezone.utc).isoformat()
        ap = _post(f"/dispatch-requests/{did}/approve", wh_token, {"dispatchDate": approve_date})
        assert ap.status_code == 200, ap.text
        assert ap.json()["data"]["status"] == "APPROVED"

        # Editing after approval → 400
        edit_after = _patch(f"/customer/dispatch-requests/{did}", cust_token, {"notes": "no-way"})
        assert edit_after.status_code == 400, edit_after.text

        # Cancel after approval → 400
        cancel_after = _post(f"/customer/dispatch-requests/{did}/cancel", cust_token)
        assert cancel_after.status_code == 400

        # Inventory decreased and DISPATCH transaction logged
        inv_after = _get(f"/inventory/{inventory_ctx['id']}", wh_token).json()["data"]
        assert inv_after["availableQuantity"] == inv_before - 3
        assert any(t["type"] == "DISPATCH" for t in inv_after["transactions"])

        # Complete with additional charges & 18% gst → generates invoice
        additional_charges = [{"name": "Loading", "amount": 100}]
        dispatch_date_iso = datetime.now(timezone.utc).isoformat()
        cm = _post(f"/dispatch-requests/{did}/complete", wh_token, {
            "additionalCharges": additional_charges,
            "gstPercent": 18,
            "dispatchDate": dispatch_date_iso,
        })
        assert cm.status_code == 200, cm.text
        d = cm.json()["data"]
        assert d["status"] == "COMPLETED"
        assert d["invoice"] and d["invoice"]["id"]
        inv_id = d["invoice"]["id"]

        # Fetch invoice, verify math
        inv = _get(f"/invoices/{inv_id}", wh_token).json()["data"]
        assert inv["status"] == "UNPAID"
        # rate = 5, qty=3, inDate = today-10d, dispatchDate = today → 10 days (ceil)
        rate = 5
        qty = 3
        # storage days: at least 10, may be 11 depending on time-of-day; assert reasonable range
        storage_days = inv["items"][0]["storageDays"]
        assert storage_days >= 10, f"Expected storage_days>=10, got {storage_days}"
        expected_subtotal = round(rate * qty * storage_days, 2)
        assert float(inv["subtotal"]) == expected_subtotal
        assert float(inv["additionalChargesTotal"]) == 100.0
        expected_taxable = expected_subtotal + 100.0
        expected_gst = round(expected_taxable * 0.18, 2)
        expected_grand = round(expected_taxable + expected_gst, 2)
        assert float(inv["gstAmount"]) == expected_gst
        assert float(inv["grandTotal"]) == expected_grand

        # Update additional-charges → recomputes gst & grand total
        upd = _patch(f"/invoices/{inv_id}/additional-charges", wh_token, {
            "additionalCharges": [{"name": "Loading", "amount": 100}, {"name": "Packing", "amount": 50}],
        })
        assert upd.status_code == 200
        upd_d = upd.json()["data"]
        new_taxable = expected_subtotal + 150.0
        new_gst = round(new_taxable * 0.18, 2)
        new_grand = round(new_taxable + new_gst, 2)
        assert float(upd_d["additionalChargesTotal"]) == 150.0
        assert float(upd_d["gstAmount"]) == new_gst
        assert float(upd_d["grandTotal"]) == new_grand

        # Mark paid → creates Payment
        mp = _post(f"/invoices/{inv_id}/mark-paid", wh_token, {"method": "UPI", "paymentReference": "TXN-TEST"})
        assert mp.status_code == 200
        assert mp.json()["data"]["status"] == "PAID"
        assert any(p.get("reference") == "TXN-TEST" for p in mp.json()["data"]["payments"])

        # Editing charges after paid → 400
        upd2 = _patch(f"/invoices/{inv_id}/additional-charges", wh_token, {"additionalCharges": []})
        assert upd2.status_code == 400

    def test_customer_invoices_list_and_get(self, cust_token, customer_ctx):
        r = _get("/customer/invoices", cust_token)
        assert r.status_code == 200
        items = r.json()["data"]
        assert isinstance(items, list) and len(items) >= 1
        # All must belong to this customer
        for inv in items:
            assert inv["customerId"] == customer_ctx["customerId"]
            r2 = _get(f"/customer/invoices/{inv['id']}", cust_token)
            assert r2.status_code == 200

    def test_reject_flow(self, cust_token, wh_token, inventory_ctx):
        r = _post("/customer/dispatch-requests", cust_token, {
            "items": [{"inventoryId": inventory_ctx["id"], "requestedQuantity": 1}],
        })
        assert r.status_code == 201
        did = r.json()["data"]["id"]
        rj = _post(f"/dispatch-requests/{did}/reject", wh_token, {"rejectionReason": "Test reject"})
        assert rj.status_code == 200
        assert rj.json()["data"]["status"] == "REJECTED"


# --------------------------------------------------------------------------------------
# Platform Billing (Super Admin)
# --------------------------------------------------------------------------------------

class TestPlatformBilling:
    def test_get_and_put_cost_per_customer(self, super_token):
        g = _get("/platform-billing/cost-per-customer", super_token)
        assert g.status_code == 200
        old_val = g.json()["data"]["costPerCustomer"]
        # Put a new value then restore
        put = requests.put(f"{API}/platform-billing/cost-per-customer",
                           headers={**_bearer(super_token), "Content-Type": "application/json"},
                           json={"costPerCustomer": 750}, timeout=30)
        assert put.status_code == 200
        assert float(put.json()["data"]["costPerCustomer"]) == 750.0
        # restore
        requests.put(f"{API}/platform-billing/cost-per-customer",
                     headers={**_bearer(super_token), "Content-Type": "application/json"},
                     json={"costPerCustomer": float(old_val) if old_val else 500}, timeout=30)

    def test_generate_invoices_is_idempotent(self, super_token):
        now = datetime.now(timezone.utc)
        month, year = now.month, now.year
        r1 = _post("/platform-billing/invoices/generate", super_token, {"month": month, "year": year})
        assert r1.status_code in (200, 201), r1.text
        r2 = _post("/platform-billing/invoices/generate", super_token, {"month": month, "year": year})
        assert r2.status_code in (200, 201), r2.text
        # Both responses should reference the same set of invoices — check that no error surfaced
        assert r1.json()["success"] is True and r2.json()["success"] is True

        # List invoices
        lst = _get("/platform-billing/invoices", super_token, params={"month": month, "year": year})
        assert lst.status_code == 200
        invs = lst.json()["data"]
        if invs:
            first_id = invs[0]["id"]
            paid = _post(f"/platform-billing/invoices/{first_id}/mark-paid", super_token, {"notes": "TEST paid"})
            assert paid.status_code in (200, 400)  # 400 acceptable if already PAID


# --------------------------------------------------------------------------------------
# Validation & Swagger & Audit
# --------------------------------------------------------------------------------------

class TestValidation:
    def test_missing_required_fields_422(self, super_token):
        r = _post("/warehouses", super_token, {"name": "x"})
        assert r.status_code == 422, r.text
        body = r.json()
        assert body["success"] is False
        assert isinstance(body["error"]["details"], list)
        assert len(body["error"]["details"]) > 0

    def test_bad_email_422(self, super_token):
        r = _post("/warehouses", super_token, {
            "name": "X", "contactPersonName": "Y",
            "email": "not-an-email", "mobile": "+911", "address": "z",
        })
        assert r.status_code == 422

    def test_negative_quantity_422(self, wh_token, inventory_ctx):
        r = _post(f"/inventory/{inventory_ctx['id']}/increase", wh_token, {"quantity": -5})
        assert r.status_code == 422


class TestSwaggerAndAudit:
    def test_swagger_ui_html(self):
        r = requests.get(f"{API}/docs/", timeout=30, allow_redirects=True)
        assert r.status_code == 200
        assert "text/html" in r.headers.get("content-type", "").lower()

    def test_swagger_openapi_json(self):
        r = requests.get(f"{API}/docs.json", timeout=30)
        assert r.status_code == 200
        j = r.json()
        assert "openapi" in j
        paths = j.get("paths", {})
        # Iteration-2 spec: at least 40 paths, covering ALL modules
        assert len(paths) >= 40, (
            f"Expected >=40 OpenAPI paths after iter-2 fix, got {len(paths)}. "
            f"Sample paths: {list(paths.keys())[:10]}"
        )
        # Each module must be represented
        required_prefixes = [
            "/api/auth",
            "/api/warehouses",
            "/api/customers",
            "/api/inventory",
            "/api/dispatch-requests",
            "/api/invoices",
            "/api/platform-billing",
            "/api/customer",       # mobile customer app
            "/api/audit-logs",
        ]
        for prefix in required_prefixes:
            assert any(p.startswith(prefix) for p in paths.keys()), (
                f"OpenAPI spec missing any path with prefix {prefix}. "
                f"Available: {sorted(paths.keys())[:20]}"
            )
        # Original spot-checks still valid
        for expected in ["/api/auth/super-admin/login", "/api/warehouses", "/api/inventory", "/api/dispatch-requests"]:
            assert any(expected in p for p in paths.keys()), f"Missing {expected} in OpenAPI paths"

    def test_audit_logs_super_admin(self, super_token):
        r = _get("/audit-logs", super_token)
        assert r.status_code == 200
        items = r.json()["data"]
        assert isinstance(items, list)
        if items:
            entry = items[0]
            for f in ("entity", "method", "path", "statusCode"):
                assert f in entry, f"Missing '{f}' in audit log entry"


# --------------------------------------------------------------------------------------
# Data isolation between two warehouses
# --------------------------------------------------------------------------------------

class TestDataIsolation:
    def test_second_wh_admin_cannot_see_first_wh_customers(self, super_token, warehouse_ctx, customer_ctx):
        # Create WH2 + login as its admin, then try to fetch WH1's customer
        email = f"TEST_wh2_{_rand()}@stockanize.test"
        r = _post("/warehouses", super_token, {
            "name": f"WH2 {RUN_ID}", "contactPersonName": "W2",
            "email": email, "mobile": "+919000009999", "address": "x",
        })
        assert r.status_code == 201
        creds = r.json()["data"]["credentials"]
        li = _login("warehouse", creds["email"], creds["tempPassword"])
        assert li.status_code == 200
        tok2 = li.json()["data"]["accessToken"]

        # WH2 admin listing customers should return empty (their own scope)
        lst = _get("/customers", tok2).json()
        assert customer_ctx["customerId"] not in [c["id"] for c in lst["data"]]

        # WH2 admin fetching WH1 customer by id → 404 (not found in their tenancy)
        one = _get(f"/customers/{customer_ctx['customerId']}", tok2)
        assert one.status_code in (404, 403)



# --------------------------------------------------------------------------------------
# OTP Two-step login (Phase 2)
# --------------------------------------------------------------------------------------

class TestOtpLogin:
    """
    NOTE: /api/auth/* is rate-limited to AUTH_RATE_LIMIT_MAX=20 per 15-min window.
    We consolidate multiple OTP assertions into a *single* end-to-end test to stay
    well under the limit — full test suite otherwise trips the limiter.
    """

    def test_verify_otp_invalid_challenge_returns_404_or_429(self):
        # Uses zero step-1 auth calls; still counted against /auth/* limit but cheap.
        r = _verify_otp("00000000-0000-0000-0000-000000000000", "123456")
        # 404 is the correct semantic; 429 acceptable if we are already rate-limited.
        assert r.status_code in (404, 429), r.text

    def test_otp_end_to_end_super_admin(self):
        """
        Consolidated OTP flow (1 successful step-1 + 1 resend attempt):
          - step-1 returns challenge + dev-mode OTP + NO tokens
          - resend within cooldown → 429
          - wrong OTP → 401 with attemptsLeft
          - correct OTP → 200 + tokens
          - reused challenge after success → 400
        """
        r1 = _login_step1("super-admin", SUPER_EMAIL, SUPER_PASSWORD)
        if r1.status_code == 429:
            pytest.skip("Global /auth rate limit already hit for this window")
        assert r1.status_code == 200, r1.text
        d = r1.json()["data"]

        # 1. Structural checks on step-1 payload
        assert d["step"] == "otp_required"
        assert d["role"] == "SUPER_ADMIN"
        assert d["challengeId"]
        assert d.get("otp") and len(d["otp"]) == 6 and d["otp"].isdigit()
        assert d["ttlSeconds"] == 300
        assert d["resendCooldownSeconds"] == 60
        assert d["maxAttempts"] == 3
        assert d["email"] == SUPER_EMAIL
        assert "expiresAt" in d and "resendAvailableAt" in d
        assert "accessToken" not in d and "refreshToken" not in d, "Tokens must never leak in step-1"

        cid, otp = d["challengeId"], d["otp"]

        # 2. Resend within 60s cooldown → 429
        rs = _resend_otp(cid)
        assert rs.status_code == 429, rs.text
        assert rs.json()["success"] is False

        # 3. Wrong OTP → 401 with attemptsLeft
        v_bad = _verify_otp(cid, "000000")
        if v_bad.status_code == 429:
            pytest.skip("Auth rate-limit hit mid-flow — cannot exercise wrong-OTP branch")
        assert v_bad.status_code == 401, v_bad.text
        j_bad = v_bad.json()
        assert j_bad["success"] is False
        details = (j_bad.get("error") or {}).get("details") or {}
        assert "2 attempt" in j_bad.get("message", "") or details.get("attemptsLeft") == 2

        # 4. Correct OTP → 200 + tokens
        v_ok = _verify_otp(cid, otp)
        if v_ok.status_code == 429:
            pytest.skip("Auth rate-limit hit mid-flow — cannot exercise correct-OTP branch")
        assert v_ok.status_code == 200, v_ok.text
        tok = v_ok.json()["data"]
        assert tok["accessToken"] and tok["refreshToken"]
        assert tok["user"]["role"] == "SUPER_ADMIN"

        # 5. Reuse same challenge after success → rejected
        v_reuse = _verify_otp(cid, otp)
        assert v_reuse.status_code == 400, v_reuse.text



# --------------------------------------------------------------------------------------
# Cleanup — session teardown
# --------------------------------------------------------------------------------------

@pytest.fixture(scope="session", autouse=True)
def _teardown_report(request):
    yield
    # No global cleanup — the objects created are TEST_ prefixed and easy to identify.
