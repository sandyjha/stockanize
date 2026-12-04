"""Hybrid API portion of the Phase-2 E2E: customer login (API-only in Phase 2)
and create a dispatch request against the inventory batch created via UI."""
import os, sys, json, requests

BASE = os.environ.get("REACT_APP_BACKEND_URL", "https://stock-hub-392.preview.emergentagent.com").rstrip("/")
API = f"{BASE}/api"

# Args: cust_email cust_pw inv_id
if len(sys.argv) < 4:
    print("usage: e2e_hybrid.py <cust_email> <cust_pw> <inv_id>")
    sys.exit(2)
cust_email, cust_pw, inv_id = sys.argv[1], sys.argv[2], sys.argv[3]

def _p(path, tok=None, j=None):
    h = {"Content-Type":"application/json"}
    if tok: h["Authorization"] = f"Bearer {tok}"
    return requests.post(f"{API}{path}", headers=h, json=j or {}, timeout=30)

# Step 1: customer login → challenge
r1 = _p("/auth/customer/login", j={"email": cust_email, "password": cust_pw})
print("step1", r1.status_code, r1.text[:300])
assert r1.status_code == 200, r1.text
d = r1.json()["data"]
cid, otp = d["challengeId"], d.get("otp")
assert otp, "no dev-mode OTP exposed"

# Step 2: verify-otp
r2 = _p("/auth/verify-otp", j={"challengeId": cid, "otp": otp})
print("step2", r2.status_code)
assert r2.status_code == 200
cust_tok = r2.json()["data"]["accessToken"]
cust_user = r2.json()["data"]["user"]
assert cust_user["role"] == "CUSTOMER"

# Step 3: create dispatch request
r3 = _p("/customer/dispatch-requests", tok=cust_tok, j={
    "items": [{"inventoryId": inv_id, "requestedQuantity": 5}],
    "notes": "E2E UI test dispatch"
})
print("dispatch", r3.status_code, r3.text[:300])
assert r3.status_code == 201, r3.text
did = r3.json()["data"]["id"]
print("DISPATCH_ID=", did)
print(json.dumps({"dispatchId": did, "customerToken": cust_tok}))
