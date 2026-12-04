/*M!999999\- enable the sandbox mode */ 
-- MariaDB dump 10.19-11.4.12-MariaDB, for debian-linux-gnu (x86_64)
--
-- Host: 10.169.6.232    Database: stockani1_wms_db
-- ------------------------------------------------------
-- Server version	11.4.12-MariaDB-ubu2404

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*M!100616 SET @OLD_NOTE_VERBOSITY=@@NOTE_VERBOSITY, NOTE_VERBOSITY=0 */;

--
-- Table structure for table `audit_logs`
--

DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` varchar(191) NOT NULL,
  `user_id` varchar(191) DEFAULT NULL,
  `user_email` varchar(191) DEFAULT NULL,
  `user_role` varchar(191) DEFAULT NULL,
  `action` varchar(191) NOT NULL,
  `entity` varchar(191) NOT NULL,
  `entity_id` varchar(191) DEFAULT NULL,
  `method` varchar(191) DEFAULT NULL,
  `path` varchar(191) DEFAULT NULL,
  `ip` varchar(191) DEFAULT NULL,
  `user_agent` varchar(191) DEFAULT NULL,
  `status_code` int(11) DEFAULT NULL,
  `meta` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`meta`)),
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `audit_logs_user_id_idx` (`user_id`),
  KEY `audit_logs_entity_idx` (`entity`),
  KEY `audit_logs_created_at_idx` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `audit_logs`
--

LOCK TABLES `audit_logs` WRITE;
/*!40000 ALTER TABLE `audit_logs` DISABLE KEYS */;
INSERT INTO `audit_logs` VALUES
('22caece1-170a-46db-a6a0-55b2d70ce343',NULL,NULL,NULL,'POST /warehouse/login','auth',NULL,'POST','/api/auth/warehouse/login','127.0.0.1','curl/8.5.0',422,'{\"durationMs\":1}','2026-08-24 17:04:00.269'),
('2f97d819-0700-489a-9727-f65e3719d2c1',NULL,NULL,NULL,'POST /warehouse/login','auth',NULL,'POST','/api/auth/warehouse/login','10.169.6.233','curl/8.5.0',422,'{\"durationMs\":3}','2026-08-24 14:09:26.623'),
('4d7adf24-b9d1-4367-8f58-fda322b429a0',NULL,NULL,NULL,'POST /warehouse/login','auth',NULL,'POST','/api/auth/warehouse/login','127.0.0.1','curl/8.5.0',422,'{\"durationMs\":1}','2026-08-24 17:04:32.382'),
('4e49b8f9-7cd4-4b23-bb85-7519b8a4ab18',NULL,NULL,NULL,'POST /customer/login','auth',NULL,'POST','/api/auth/customer/login','127.0.0.1','curl/8.5.0',401,'{\"durationMs\":14}','2026-08-24 18:24:51.523'),
('74129618-0104-4915-886f-f8bb22cce521',NULL,NULL,NULL,'POST /api/auth/customer/login','auth',NULL,'POST','/api/auth/customer/login','52.23.177.192','PostmanRuntime/7.56.0',404,'{\"durationMs\":0}','2026-08-04 10:35:36.562'),
('77613fdb-7adf-4f8c-8183-b26666b87aff',NULL,NULL,NULL,'POST /warehouse/login','auth',NULL,'POST','/api/auth/warehouse/login','127.0.0.1','curl/8.5.0',422,'{\"durationMs\":4}','2026-08-24 14:04:04.929'),
('a2fe104a-c928-4718-91e3-b1b16b7ed57c',NULL,NULL,NULL,'POST /warehouse/login','auth',NULL,'POST','/api/auth/warehouse/login','127.0.0.1','curl/8.5.0',422,'{\"durationMs\":1}','2026-08-24 14:14:42.638');
/*!40000 ALTER TABLE `audit_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `business_id_counters`
--

DROP TABLE IF EXISTS `business_id_counters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `business_id_counters` (
  `key` varchar(191) NOT NULL,
  `value` int(11) NOT NULL DEFAULT 0,
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `business_id_counters`
--

LOCK TABLES `business_id_counters` WRITE;
/*!40000 ALTER TABLE `business_id_counters` DISABLE KEYS */;
INSERT INTO `business_id_counters` VALUES
('dispatch',14,'2026-08-25 21:07:02.000'),
('inventory',9,'2026-08-21 12:47:43.000'),
('invoice_2026',6,'2026-08-25 00:30:07.000');
/*!40000 ALTER TABLE `business_id_counters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customer_profiles`
--

DROP TABLE IF EXISTS `customer_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_profiles` (
  `id` varchar(191) NOT NULL,
  `customer_id` varchar(191) NOT NULL,
  `gst_number` varchar(191) DEFAULT NULL,
  `pan_number` varchar(191) DEFAULT NULL,
  `city` varchar(191) DEFAULT NULL,
  `state` varchar(191) DEFAULT NULL,
  `country` varchar(191) DEFAULT NULL,
  `pincode` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `customer_profiles_customer_id_key` (`customer_id`),
  CONSTRAINT `customer_profiles_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customer_profiles`
--

LOCK TABLES `customer_profiles` WRITE;
/*!40000 ALTER TABLE `customer_profiles` DISABLE KEYS */;
INSERT INTO `customer_profiles` VALUES
('807e3556-023e-4154-aa55-54e5744bad70','d6547393-1f90-49c1-bace-bc5b914d9ed1',NULL,NULL,NULL,NULL,'India',NULL,'2026-08-02 17:50:32.123','2026-08-02 17:50:32.123'),
('cfa08323-4384-454f-8f85-3ba3679b5345','960a15d8-f5ed-440b-b724-a9f7e681a194','22ABCDE1234F1Z5','ABCDE1234F','Indore','Madhya Pradesh','India','453001','2026-08-04 10:56:36.101','2026-08-25 09:33:58.245'),
('e976ab83-5d78-4f3d-9069-d636b20fcece','01103662-9c97-41d7-8b33-1abd726cbfaf',NULL,NULL,NULL,NULL,'India',NULL,'2026-08-04 17:07:22.972','2026-08-04 17:07:22.972');
/*!40000 ALTER TABLE `customer_profiles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customers`
--

DROP TABLE IF EXISTS `customers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `customers` (
  `id` varchar(191) NOT NULL,
  `warehouse_id` varchar(191) NOT NULL,
  `business_name` varchar(191) NOT NULL,
  `business_logo_url` varchar(191) DEFAULT NULL,
  `contact_person` varchar(191) NOT NULL,
  `business_email` varchar(191) NOT NULL,
  `business_phone` varchar(191) NOT NULL,
  `business_category` varchar(191) DEFAULT NULL,
  `address` varchar(191) NOT NULL,
  `per_carton_per_day_rate` decimal(12,4) NOT NULL,
  `status` enum('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE',
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0,
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_by` varchar(191) DEFAULT NULL,
  `updated_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `customers_warehouse_id_business_email_key` (`warehouse_id`,`business_email`),
  KEY `customers_warehouse_id_idx` (`warehouse_id`),
  KEY `customers_status_idx` (`status`),
  CONSTRAINT `customers_warehouse_id_fkey` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customers`
--

LOCK TABLES `customers` WRITE;
/*!40000 ALTER TABLE `customers` DISABLE KEYS */;
INSERT INTO `customers` VALUES
('01103662-9c97-41d7-8b33-1abd726cbfaf','e8dd76ad-1f5b-4a06-82cb-e7f5b93923b9','Swastik Warehouse',NULL,'Sanjay','rahulk3981@gmail.com','9930439845','Pharma','Mumbai',4.0000,'ACTIVE',0,NULL,'7dda3d4e-f13c-48d1-83db-c8d93206e3ac','7dda3d4e-f13c-48d1-83db-c8d93206e3ac','2026-08-04 17:07:22.972','2026-08-04 17:07:22.972'),
('960a15d8-f5ed-440b-b724-a9f7e681a194','2ecb0a98-a347-435c-b449-6ca00ee38134','Relaince Jio',NULL,'Sandeep Jha','sandeepkumarjha50@gmail.com','8449807302','Telecom','59,Prabhu Mishra Vihar, Kuti Betma Road, Near South Valley, Ranmal Billod, Betma, Indore, Madhya Pradesh\nDepalpur',10.0000,'ACTIVE',0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-04 10:56:36.101','2026-08-25 09:33:58.243'),
('d6547393-1f90-49c1-bace-bc5b914d9ed1','fad44c7b-c725-4a13-9686-62f7acad8250','Reliance-Rahul',NULL,'Rahul','divagra1212@gmail.com','8449807302','Pharma','Mau, Indore',5.0000,'ACTIVE',0,NULL,'deb6ba59-40a2-4388-ac63-b82bb989a21a','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-02 17:50:32.123','2026-08-02 17:50:32.123');
/*!40000 ALTER TABLE `customers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `dispatch_request_items`
--

DROP TABLE IF EXISTS `dispatch_request_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `dispatch_request_items` (
  `id` varchar(191) NOT NULL,
  `dispatch_request_id` varchar(191) NOT NULL,
  `inventory_id` varchar(191) NOT NULL,
  `product_name` varchar(191) NOT NULL,
  `batch_number` varchar(191) NOT NULL,
  `requested_quantity` int(11) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `dispatch_request_items_dispatch_request_id_idx` (`dispatch_request_id`),
  KEY `dispatch_request_items_inventory_id_idx` (`inventory_id`),
  CONSTRAINT `dispatch_request_items_dispatch_request_id_fkey` FOREIGN KEY (`dispatch_request_id`) REFERENCES `dispatch_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `dispatch_request_items_inventory_id_fkey` FOREIGN KEY (`inventory_id`) REFERENCES `inventory` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dispatch_request_items`
--

LOCK TABLES `dispatch_request_items` WRITE;
/*!40000 ALTER TABLE `dispatch_request_items` DISABLE KEYS */;
INSERT INTO `dispatch_request_items` VALUES
('18e3331c-c937-4e72-8848-2a9493232261','d4835b6e-c1cf-46bc-83ea-4c2639e973f7','df561a91-fef8-4bce-bc5c-19d1111c3043','ABC','asdasdsad',5,'2026-08-20 09:11:49.298','2026-08-20 09:11:49.298'),
('1a99c995-fac7-443e-bf78-ad289fed02b0','cae6be50-ce48-4c05-9ed4-2933eb0d6da5','d5837f3a-5441-4a2c-956d-5f5794ad8a36','ABC','BTGC-100',15,'2026-08-20 09:04:51.708','2026-08-20 09:04:51.708'),
('2635b7d8-78b5-467b-a3f6-be4a51261dbb','6b96ce5c-1b49-49e4-a2d2-2dc2f1494431','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','Cough Syrup','BTC-2589',2,'2026-08-07 12:10:25.616','2026-08-07 12:10:25.616'),
('292453e6-e22c-4615-a12e-111df43d72e4','01d4ce2c-37f7-4a66-ba38-fe7449d7b050','d5837f3a-5441-4a2c-956d-5f5794ad8a36','ABC','BTGC-100',5,'2026-08-20 09:10:51.910','2026-08-20 09:10:51.910'),
('31880ae5-15e4-4b85-b23e-06a977f68f15','843ea338-ae5d-4d00-9aa1-a6f9740b9614','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','Cough Syrup','BTC-2589',1,'2026-08-07 15:58:52.129','2026-08-07 15:58:52.129'),
('3a8b5667-1171-4435-875c-1e6f7d1b3f47','703c8c83-d222-4d99-b54e-bca42a0e9378','df561a91-fef8-4bce-bc5c-19d1111c3043','ABC','asdasdsad',20,'2026-08-20 16:53:06.775','2026-08-20 16:53:06.775'),
('770d12fe-88dc-482f-bd4a-4ade6bc19186','40d5539e-baf5-4e7c-8c3f-d0eca636b26b','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','Cough Syrup','BTC-2589',4,'2026-08-07 12:34:59.247','2026-08-07 12:34:59.247'),
('7ad70386-98ba-48fd-b41c-861079ec6d2a','3cd81175-228f-4f88-85a3-c440f3001ae3','df561a91-fef8-4bce-bc5c-19d1111c3043','ABC','asdasdsad',90,'2026-08-19 15:47:22.459','2026-08-19 15:47:22.459'),
('7f61895b-9b7d-4e1c-9bbd-aafa19981a13','8ce6d38c-247f-4217-8702-f4b6f03f315d','d5837f3a-5441-4a2c-956d-5f5794ad8a36','ABC','BTGC-100',1,'2026-08-20 09:21:47.101','2026-08-20 09:21:47.101'),
('8933735a-006c-4ba4-b224-c4b4e2331e3d','ef9ebfd3-8726-4140-9ad4-442598b497a7','df561a91-fef8-4bce-bc5c-19d1111c3043','ABC','asdasdsad',3,'2026-08-20 09:10:55.988','2026-08-20 09:10:55.988'),
('a2cb4b24-fd1a-49a1-b7d9-a82de06d26e5','79c42f89-7fcf-43f8-9932-2b8ff4bda6bf','d5837f3a-5441-4a2c-956d-5f5794ad8a36','ABC','BTGC-100',5,'2026-08-20 19:21:34.366','2026-08-20 19:21:34.366'),
('a8514e2f-f811-4402-adef-12f209b0cafd','139cc037-afb5-448f-a787-59e374b654e4','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','Cough Syrup','BTC-2589',10,'2026-08-07 09:06:19.546','2026-08-07 09:06:19.546'),
('b710847b-cecb-4f7d-a826-f60388c3f380','47892e42-6a16-481a-b723-0318321a1e55','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','Cough Syrup','BTC-2589',3,'2026-08-07 15:56:36.781','2026-08-07 15:56:36.781'),
('ba1745f5-1ee1-49ae-ae6d-7dee7a810992','65c193e2-6abe-4838-aa20-27f99dbdafd2','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','Cough Syrup','BTC-2589',10,'2026-08-06 18:09:33.649','2026-08-06 18:09:33.649'),
('bf90ca3a-773f-4394-93d6-dec29ff60865','8a53a5dc-818d-48e4-8576-4521c8291ccd','9cefcddc-50b7-4c3d-96bb-71a2920b316a','ABC','csdfsf',3,'2026-08-25 15:37:02.629','2026-08-25 15:37:02.629'),
('d64963e2-d8b7-4360-9a25-734b399c2b4f','8ccd89dc-aeef-4dc3-b1d5-32420976724e','d5837f3a-5441-4a2c-956d-5f5794ad8a36','ABC','BTGC-100',2,'2026-08-20 09:12:31.508','2026-08-20 09:12:31.508'),
('d8e1a776-2f33-4bc5-871c-9ff918df3ca9','b5a103e3-b1bc-4bc3-a10b-96b50df05826','d5837f3a-5441-4a2c-956d-5f5794ad8a36','ABC','BTGC-100',17,'2026-08-20 09:03:19.610','2026-08-20 09:03:19.610'),
('da8f38af-566b-4e77-a781-39eab2d20f1b','8872fb06-8fcb-4aad-9187-d1413621a303','9cefcddc-50b7-4c3d-96bb-71a2920b316a','ABC','csdfsf',4,'2026-08-24 18:59:11.882','2026-08-24 18:59:11.882'),
('f1400528-a6e6-4c90-923b-ab62b2adf656','7d9cfa01-0340-4fb7-a00b-491dd41422df','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','Cough Syrup','BTC-2589',4,'2026-08-19 11:02:12.939','2026-08-19 11:02:12.939'),
('fb05c70f-4cf8-4ff8-b93e-574d49985ba8','a1f99a69-c36d-4c44-9b9d-918b37396c5d','d5837f3a-5441-4a2c-956d-5f5794ad8a36','ABC','BTGC-100',50,'2026-08-20 09:05:56.255','2026-08-20 09:05:56.255');
/*!40000 ALTER TABLE `dispatch_request_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `dispatch_requests`
--

DROP TABLE IF EXISTS `dispatch_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `dispatch_requests` (
  `id` varchar(191) NOT NULL,
  `business_id` varchar(191) DEFAULT NULL,
  `warehouse_id` varchar(191) NOT NULL,
  `customer_id` varchar(191) NOT NULL,
  `status` enum('PENDING','APPROVED','REJECTED','COMPLETED','DISPATCHED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `notes` varchar(191) DEFAULT NULL,
  `requested_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `approved_at` datetime(3) DEFAULT NULL,
  `rejected_at` datetime(3) DEFAULT NULL,
  `completed_at` datetime(3) DEFAULT NULL,
  `cancelled_at` datetime(3) DEFAULT NULL,
  `dispatch_date` datetime(3) DEFAULT NULL,
  `rejection_reason` varchar(191) DEFAULT NULL,
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0,
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_by` varchar(191) DEFAULT NULL,
  `updated_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  `customer_invoice_number` varchar(191) DEFAULT NULL,
  `dispatch_invoice_number` varchar(191) DEFAULT NULL,
  `requested_dispatch_date` datetime(3) DEFAULT NULL,
  `cancelled_by` varchar(191) DEFAULT NULL,
  `cancelled_by_role` varchar(191) DEFAULT NULL,
  `cancellation_note` varchar(191) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `dispatch_requests_business_id_key` (`business_id`),
  KEY `dispatch_requests_warehouse_id_idx` (`warehouse_id`),
  KEY `dispatch_requests_customer_id_idx` (`customer_id`),
  KEY `dispatch_requests_status_idx` (`status`),
  CONSTRAINT `dispatch_requests_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `dispatch_requests_warehouse_id_fkey` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dispatch_requests`
--

LOCK TABLES `dispatch_requests` WRITE;
/*!40000 ALTER TABLE `dispatch_requests` DISABLE KEYS */;
INSERT INTO `dispatch_requests` VALUES
('01d4ce2c-37f7-4a66-ba38-fe7449d7b050','DSP-000006','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','DISPATCHED',NULL,'2026-08-20 09:10:51.908','2026-08-20 09:14:38.977',NULL,'2026-08-20 09:15:04.031',NULL,'2026-08-20 00:00:00.000',NULL,0,NULL,'d6547393-1f90-49c1-bace-bc5b914d9ed1','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:10:51.908','2026-08-24 19:11:10.163',NULL,NULL,'2026-08-20 09:10:51.908',NULL,NULL,NULL),
('139cc037-afb5-448f-a787-59e374b654e4',NULL,'2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','DISPATCHED','string','2026-08-07 09:06:19.544','2026-08-07 15:59:03.874',NULL,'2026-08-19 11:13:44.482',NULL,'2026-08-19 00:00:00.000',NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-07 09:06:19.544','2026-08-24 19:11:10.147',NULL,NULL,'2026-08-07 09:06:19.544',NULL,NULL,NULL),
('3cd81175-228f-4f88-85a3-c440f3001ae3','DSP-000002','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','DISPATCHED','snndnd','2026-08-19 15:47:22.457','2026-08-19 15:47:33.788',NULL,'2026-08-19 15:47:59.994',NULL,'2026-08-19 00:00:00.000',NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:47:22.457','2026-08-24 19:11:10.156',NULL,NULL,'2026-08-19 15:47:22.457',NULL,NULL,NULL),
('40d5539e-baf5-4e7c-8c3f-d0eca636b26b',NULL,'2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','COMPLETED',NULL,'2026-08-07 12:34:59.244','2026-08-07 15:46:44.057',NULL,'2026-08-07 15:47:31.906',NULL,'2026-08-07 00:00:00.000',NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-07 12:34:59.244','2026-08-24 19:11:10.151',NULL,NULL,'2026-08-07 12:34:59.244',NULL,NULL,NULL),
('47892e42-6a16-481a-b723-0318321a1e55',NULL,'2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','COMPLETED','tesnn','2026-08-07 15:56:36.778','2026-08-12 08:19:12.887',NULL,'2026-08-12 08:32:34.296',NULL,'2026-08-12 00:00:00.000',NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-07 15:56:36.778','2026-08-24 19:11:10.152',NULL,NULL,'2026-08-07 15:56:36.778',NULL,NULL,NULL),
('65c193e2-6abe-4838-aa20-27f99dbdafd2',NULL,'2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','REJECTED',NULL,'2026-08-06 18:09:33.646',NULL,'2026-08-12 08:19:58.267',NULL,NULL,NULL,'Reject',0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-06 18:09:33.646','2026-08-24 19:11:10.143',NULL,NULL,'2026-08-06 18:09:33.646',NULL,NULL,NULL),
('6b96ce5c-1b49-49e4-a2d2-2dc2f1494431',NULL,'2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','DISPATCHED',NULL,'2026-08-07 12:10:25.614','2026-08-18 16:34:32.887',NULL,'2026-08-19 10:33:48.604',NULL,'2026-08-19 00:00:00.000',NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-07 12:10:25.614','2026-08-24 19:11:10.149',NULL,NULL,'2026-08-07 12:10:25.614',NULL,NULL,NULL),
('703c8c83-d222-4d99-b54e-bca42a0e9378','DSP-000011','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','DISPATCHED','test','2026-08-20 16:53:06.773','2026-08-20 16:55:15.732',NULL,'2026-08-20 16:55:24.202',NULL,'2026-08-20 00:00:00.000',NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-20 16:53:06.773','2026-08-24 19:11:10.170',NULL,NULL,'2026-08-20 16:53:06.773',NULL,NULL,NULL),
('79c42f89-7fcf-43f8-9932-2b8ff4bda6bf','DSP-000012','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','PENDING',NULL,'2026-08-20 19:21:34.364',NULL,NULL,NULL,NULL,NULL,NULL,0,NULL,'d6547393-1f90-49c1-bace-bc5b914d9ed1','d6547393-1f90-49c1-bace-bc5b914d9ed1','2026-08-20 19:21:34.364','2026-08-24 19:11:10.172',NULL,NULL,'2026-08-20 19:21:34.364',NULL,NULL,NULL),
('7d9cfa01-0340-4fb7-a00b-491dd41422df','DSP-000001','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','DISPATCHED',NULL,'2026-08-19 11:02:12.937','2026-08-19 11:02:34.292',NULL,'2026-08-19 11:02:48.480',NULL,'2026-08-19 00:00:00.000',NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 11:02:12.937','2026-08-24 19:11:10.155',NULL,NULL,'2026-08-19 11:02:12.937',NULL,NULL,NULL),
('843ea338-ae5d-4d00-9aa1-a6f9740b9614',NULL,'2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','REJECTED',NULL,'2026-08-07 15:58:52.125',NULL,'2026-08-07 16:00:56.740',NULL,NULL,NULL,'No availability of Labour and Vehicle on the same day',0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-07 15:58:52.125','2026-08-24 19:11:10.153',NULL,NULL,'2026-08-07 15:58:52.125',NULL,NULL,NULL),
('8872fb06-8fcb-4aad-9187-d1413621a303','DSP-000013','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','DISPATCHED','Testing dispatch notes and date saving','2026-08-24 18:59:11.879','2026-08-24 18:59:54.000',NULL,'2026-08-24 19:00:07.544',NULL,'2026-08-24 19:00:07.544',NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-24 18:59:11.879','2026-08-24 19:08:09.822',NULL,'INV-DISP-001','2026-08-26 00:00:00.000',NULL,NULL,NULL),
('8a53a5dc-818d-48e4-8576-4521c8291ccd','DSP-000014','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','PENDING',NULL,'2026-08-25 15:37:02.627',NULL,NULL,NULL,NULL,NULL,NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','960a15d8-f5ed-440b-b724-a9f7e681a194','2026-08-25 15:37:02.627','2026-08-25 15:37:02.627',NULL,NULL,NULL,NULL,NULL,NULL),
('8ccd89dc-aeef-4dc3-b1d5-32420976724e','DSP-000009','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','DISPATCHED',NULL,'2026-08-20 09:12:31.506','2026-08-20 09:13:07.939',NULL,'2026-08-20 09:13:16.970',NULL,'2026-08-20 00:00:00.000',NULL,0,NULL,'d6547393-1f90-49c1-bace-bc5b914d9ed1','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:12:31.506','2026-08-24 19:11:10.167',NULL,NULL,'2026-08-20 09:12:31.506',NULL,NULL,NULL),
('8ce6d38c-247f-4217-8702-f4b6f03f315d','DSP-000010','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','APPROVED',NULL,'2026-08-20 09:21:47.098','2026-08-20 09:22:34.959',NULL,NULL,NULL,'2026-08-20 09:22:34.959',NULL,0,NULL,'d6547393-1f90-49c1-bace-bc5b914d9ed1','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:21:47.098','2026-08-24 19:11:10.169',NULL,NULL,'2026-08-20 09:21:47.098',NULL,NULL,NULL),
('a1f99a69-c36d-4c44-9b9d-918b37396c5d','DSP-000005','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','DISPATCHED',NULL,'2026-08-20 09:05:56.253','2026-08-20 09:07:39.694',NULL,'2026-08-20 09:07:39.710',NULL,'2026-08-20 00:00:00.000',NULL,0,NULL,'d6547393-1f90-49c1-bace-bc5b914d9ed1','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:05:56.253','2026-08-24 19:11:10.161',NULL,NULL,'2026-08-20 09:05:56.253',NULL,NULL,NULL),
('b5a103e3-b1bc-4bc3-a10b-96b50df05826','DSP-000003','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','DISPATCHED','Amubja cement dispatch ','2026-08-20 09:03:19.607','2026-08-20 09:08:21.417',NULL,'2026-08-20 09:08:21.430',NULL,'2026-08-20 00:00:00.000',NULL,0,NULL,'d6547393-1f90-49c1-bace-bc5b914d9ed1','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:03:19.607','2026-08-24 19:11:10.158',NULL,NULL,'2026-08-20 09:03:19.607',NULL,NULL,NULL),
('cae6be50-ce48-4c05-9ed4-2933eb0d6da5','DSP-000004','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','DISPATCHED',NULL,'2026-08-20 09:04:51.706','2026-08-20 09:08:08.335',NULL,'2026-08-20 09:08:08.345',NULL,'2026-08-20 00:00:00.000',NULL,0,NULL,'d6547393-1f90-49c1-bace-bc5b914d9ed1','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:04:51.706','2026-08-24 19:11:10.159',NULL,NULL,'2026-08-20 09:04:51.706',NULL,NULL,NULL),
('d4835b6e-c1cf-46bc-83ea-4c2639e973f7','DSP-000008','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','DISPATCHED',NULL,'2026-08-20 09:11:49.297','2026-08-20 16:58:30.797',NULL,'2026-08-20 18:33:52.353',NULL,'2026-08-20 00:00:00.000',NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-20 09:11:49.297','2026-08-24 19:11:10.166',NULL,NULL,'2026-08-20 09:11:49.297',NULL,NULL,NULL),
('ef9ebfd3-8726-4140-9ad4-442598b497a7','DSP-000007','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','DISPATCHED',NULL,'2026-08-20 09:10:55.986','2026-08-24 19:44:57.447',NULL,'2026-08-24 19:44:57.459',NULL,'2026-08-24 00:00:00.000',NULL,0,NULL,'960a15d8-f5ed-440b-b724-a9f7e681a194','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-20 09:10:55.986','2026-08-24 19:44:57.460',NULL,NULL,'2026-08-20 09:10:55.986',NULL,NULL,NULL);
/*!40000 ALTER TABLE `dispatch_requests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `email_logs`
--

DROP TABLE IF EXISTS `email_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_logs` (
  `id` varchar(191) NOT NULL,
  `to_email` varchar(191) NOT NULL,
  `subject` varchar(191) NOT NULL,
  `body` varchar(191) NOT NULL,
  `status` enum('QUEUED','SENT','FAILED') NOT NULL DEFAULT 'QUEUED',
  `error_message` varchar(191) DEFAULT NULL,
  `sent_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `email_logs_to_email_idx` (`to_email`),
  KEY `email_logs_status_idx` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `email_logs`
--

LOCK TABLES `email_logs` WRITE;
/*!40000 ALTER TABLE `email_logs` DISABLE KEYS */;
INSERT INTO `email_logs` VALUES
('00660982-eb7a-46f4-94a9-317c60124b46','admin@stockanize.com','Your Stockanize login code: 229872','Your Stockanize one-time login code is 229872. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-25 11:07:39.930','2026-08-25 11:07:32.172'),
('006db136-7216-4513-a60f-57df8d8513b5','sandeepkumarjha50@gmail.com','Your Stockanize login code: 787500','Your Stockanize one-time login code is 787500. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 11:59:01.517','2026-08-15 11:59:00.957'),
('00f4dfd6-b736-4277-a0bf-0cf4c59b6d12','guptadivyanshu877@gmail.com','Reset your Stockanize password','Reset your Stockanize password:\nhttps://stockanize.com/warehouse/login/reset-password?token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZWI2YmE1OS00MGEyLTQzODgtYWM2My1iODJiYjk4OWEyMWEiLC','SENT',NULL,'2026-08-19 13:15:36.934','2026-08-19 13:15:36.433'),
('0432ca94-b873-404b-acbb-23000515599c','sandeepkumarjha50@gmail.com','Your Stockanize login code: 897882','Your Stockanize one-time login code is 897882. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 09:41:48.526','2026-08-06 09:41:47.935'),
('0484a50a-09a4-432c-96d7-edf7cb1490f7','sandeepkumarjha50@gmail.com','Your Stockanize login code: 274546','Your Stockanize one-time login code is 274546. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 10:38:43.977','2026-08-06 10:38:43.621'),
('06bc3198-2f65-46a9-95a7-2fa6243af74b','sandeepkumarjha50@gmail.com','Your Stockanize login code: 286697','Your Stockanize one-time login code is 286697. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 17:47:12.460','2026-08-14 17:47:12.139'),
('08272ebe-aa13-4f1d-ae44-b2da0fcc89ec','sandeepkumarjha50@gmail.com','Your Stockanize login code: 658609','Your Stockanize one-time login code is 658609. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 10:44:38.235','2026-08-15 10:44:37.927'),
('0a685b22-8eb4-4fb7-b550-9141d31bd3d8','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 362134','Your Stockanize one-time login code is 362134. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-25 04:39:55.273','2026-08-25 04:39:54.516'),
('0d1377bb-888f-432e-8e06-189ce5beff4b','sandeepkumarjha50@gmail.com','Your Stockanize login code: 775159','Your Stockanize one-time login code is 775159. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-20 16:45:42.561','2026-08-20 16:45:42.254'),
('103590ae-0a2a-4f2a-a7ba-54eb94a0f1b6','admin@stockanize.com','Your Stockanize login code: 212387','Your Stockanize one-time login code is 212387. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 16:57:35.336','2026-08-04 16:57:34.027'),
('10ee97e9-3f8e-4294-9517-2f987e630f01','divagra1212@gmail.com','Your Stockanize login code: 096147','Your Stockanize one-time login code is 096147. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-20 08:59:41.162','2026-08-20 08:59:40.774'),
('11f52638-2fc1-4d16-b446-4f538ecb9e6d','arabindajena79@gmail.com','Your Stockanize login code: 167156','Your Stockanize one-time login code is 167156. It expires in 5 minute(s). Do not share it.','QUEUED',NULL,NULL,'2026-08-18 10:13:13.565'),
('1370ed95-ac49-4d51-83b9-db2d245669ca','divagra1212@gmail.com','Your Stockanize login code: 265296','Your Stockanize one-time login code is 265296. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-05 09:47:51.543','2026-08-05 09:47:51.131'),
('14015fe0-7140-44d2-aa5c-c40a61165c75','sandeepkumarjha50@gmail.com','Your Stockanize login code: 301298','Your Stockanize one-time login code is 301298. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-20 21:03:09.356','2026-08-20 21:02:52.977'),
('184bcaf0-1d75-433f-8b36-2e67abba568c','sandeepkumarjha50@gmail.com','Your Stockanize login code: 129601','Your Stockanize one-time login code is 129601. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-20 21:03:19.131','2026-08-20 21:03:18.811'),
('188ab9f7-e419-4736-9951-ddc2157c1c79','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 688189','Your Stockanize one-time login code is 688189. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-24 19:46:46.261','2026-08-24 19:46:44.515'),
('191cdecb-ebb6-4e47-befb-f163a2b51c2d','admin@stockanize.com','Your Stockanize login code: 405537','Your Stockanize one-time login code is 405537. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-02 17:38:29.770','2026-08-02 17:38:23.303'),
('1a2f53c2-9eb6-45b6-b8f6-1afa7af56fe5','admin@stockanize.com','Your Stockanize login code: 596202','Your Stockanize one-time login code is 596202. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-19 13:18:34.497','2026-08-19 13:18:32.577'),
('1c045b38-5eee-402c-a620-8865c02687bb','sandeepkumarjha50@gmail.com','Your Stockanize login code: 097137','Your Stockanize one-time login code is 097137. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-13 10:38:39.988','2026-08-13 10:38:34.641'),
('1cbd5271-31b5-477d-9722-185e343c0258','admin@stockanize.com','Your Stockanize login code: 572269','Your Stockanize one-time login code is 572269. It expires in 5 minute(s). Do not share it.','FAILED','Invalid login: 535-5.7.8 Username and Password not accepted. For more information, go to\n535 5.7.8  https://support.google.com/mail/?p=BadCredentials a92af1059eb24-13fab4cb50dsm38188046c88.10',NULL,'2026-08-02 17:09:27.221'),
('1d0ed99c-4493-417e-b86f-08f86aafcfc2','admin@stockanize.com','Your Stockanize login code: 988025','Your Stockanize one-time login code is 988025. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 10:36:39.773','2026-08-04 10:36:33.980'),
('1ffca109-92d9-4cb6-99e7-51661cfdd653','sandeepkumarjha50@gmail.com','Your Stockanize login code: 359807','Your Stockanize one-time login code is 359807. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 17:51:11.580','2026-08-14 17:51:11.145'),
('214def90-0fa5-4ae4-8940-eac12be62713','sandeepkumarjha50@gmail.com','Your Stockanize login code: 218108','Your Stockanize one-time login code is 218108. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-20 21:03:31.141','2026-08-20 21:03:04.544'),
('26c16266-6e9e-4141-8358-854a1b6c8822','rahult301@gmail.com','Your Stockanize login code: 777301','Your Stockanize one-time login code is 777301. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 17:03:54.563','2026-08-04 17:03:54.246'),
('275cd86d-2b1a-4e34-88d1-3f95d6a5ca27','divagra1212@gmail.com','Your Stockanize login code: 310679','Your Stockanize one-time login code is 310679. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 09:15:43.034','2026-08-04 09:15:26.422'),
('28e362a6-6f0a-4820-8807-c59758af5ed4','guptadivyanshu877@gmail.com','Welcome to Stockanize WMS — Sandeep Warehouse ','Welcome to Stockanize WMS — Sandeep Warehouse \nLogin: https://stockanize.com/warehouse/login\nEmail: guptadivyanshu877@gmail.com\nTemporary Password: PbaU49Bc!C\nPlease change your password afte','SENT',NULL,'2026-08-02 17:46:13.799','2026-08-02 17:45:58.078'),
('2a5829a0-7dd1-4d92-8bff-4cac62cc9e4e','sandeepkumarjha50@gmail.com','Your Stockanize login code: 840756','Your Stockanize one-time login code is 840756. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 18:00:24.450','2026-08-06 18:00:19.131'),
('2aa56c45-4aec-4529-b811-ea271fd17644','guptadivyanshu877@gmail.com','Your Stockanize login code: 545219','Your Stockanize one-time login code is 545219. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-20 08:55:30.996','2026-08-20 08:55:30.652'),
('306ffefc-7ecc-496f-b376-1fa74ac171a2','sandeepkumarjha50@gmail.com','Your Stockanize login code: 457495','Your Stockanize one-time login code is 457495. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-20 09:06:51.296','2026-08-20 09:06:50.902'),
('31e1c743-add0-41bc-b7bb-b577ec8c3447','admin@stockanize.com','Your Stockanize login code: 753153','Your Stockanize one-time login code is 753153. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 09:06:04.875','2026-08-14 09:05:59.509'),
('3521d70d-d979-4c56-8cbd-d3ad5f384c1d','admin@stockanize.com','Your Stockanize login code: 588419','Your Stockanize one-time login code is 588419. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-18 15:03:06.157','2026-08-18 15:03:05.796'),
('3614419a-f9c1-4145-894e-2d72052215b0','sandeepkumarjha50@gmail.com','Your Stockanize login code: 177856','Your Stockanize one-time login code is 177856. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 10:27:07.393','2026-08-06 10:27:01.817'),
('3efbbc7c-5660-4311-a55a-db2fec805e50','sandeepkumarjha50@gmail.com','Your Stockanize login code: 886827','Your Stockanize one-time login code is 886827. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-13 10:38:36.508','2026-08-13 10:38:20.883'),
('414deb64-bb38-469e-8f46-00c2d71945ec','sandeepkumarjha50@gmail.com','Your Stockanize login code: 797023','Your Stockanize one-time login code is 797023. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-18 16:44:37.464','2026-08-18 16:44:32.122'),
('43656dda-7834-4a0b-8f15-82df11c879f1','sandeepkumarjha50@gmail.com','Your Stockanize login code: 603249','Your Stockanize one-time login code is 603249. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 12:22:31.918','2026-08-15 12:22:31.564'),
('44b9d5be-d4a9-4131-a40b-812b311dbf6b','sandeepkumarjha50@gmail.com','Your Stockanize login code: 329391','Your Stockanize one-time login code is 329391. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 08:46:05.997','2026-08-06 08:46:05.653'),
('456f297b-3e5f-43ea-b40d-633f0d27a255','sandeepkumarjha50@gmail.com','Your Stockanize login code: 837743','Your Stockanize one-time login code is 837743. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 16:13:57.876','2026-08-14 16:13:15.490'),
('48ca8346-c946-4777-ae80-fd95d2e85c31','sandeepkumarjha50@gmail.com','Your Stockanize login code: 683999','Your Stockanize one-time login code is 683999. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-11 10:49:58.495','2026-08-11 10:49:53.102'),
('49c6c6d6-43a2-47b5-9baf-e583b0f870c7','sandeepkumarjha50@gmail.com','Your Stockanize login code: 075660','Your Stockanize one-time login code is 075660. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-20 16:45:55.203','2026-08-20 16:45:29.866'),
('4b33eb42-2875-4596-a8b5-1507ba1232f1','sandeepkumarjha50@gmail.com','Your Stockanize login code: 616417','Your Stockanize one-time login code is 616417. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 16:13:27.838','2026-08-14 16:13:27.455'),
('4c4d1db8-0b6f-4e0a-854a-a8e5116d05c5','admin@stockanize.com','Your Stockanize login code: 960309','Your Stockanize one-time login code is 960309. It expires in 5 minute(s). Do not share it.','QUEUED',NULL,NULL,'2026-08-18 13:50:48.041'),
('4d930970-0775-47b2-bbee-aa10bdc1ebbe','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 573818','Your Stockanize one-time login code is 573818. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-25 16:09:47.122','2026-08-25 16:09:46.783'),
('5288ff9a-fca0-41f8-b496-2a4b485fe4c0','admin@stockanize.com','Your Stockanize login code: 219271','Your Stockanize one-time login code is 219271. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 10:29:19.150','2026-08-04 10:29:03.757'),
('54efb79a-757d-47b5-9b71-5b0a7ecdef8c','admin@stockanize.com','Your Stockanize login code: 552800','Your Stockanize one-time login code is 552800. It expires in 5 minute(s). Do not share it.','QUEUED',NULL,NULL,'2026-08-18 13:35:36.162'),
('55623f33-ec24-4d42-9a43-68bcaae9be7b','admin@stockanize.com','Your Stockanize login code: 415208','Your Stockanize one-time login code is 415208. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 16:49:26.298','2026-08-04 16:49:25.953'),
('59d5105c-9b26-4aef-80c2-590aa4640808','rahulk3981@gmail.com','Welcome to Swastik Warehouse on Stockanize','Hello Sanjay,\nYour account has been created.\nMobile: https://stockanize.com/download\nWeb: https://stockanize.com/customer/login\nEmail: rahulk3981@gmail.com\nTemp Password: %e@r7nh6FV','SENT',NULL,'2026-08-04 17:07:24.882','2026-08-04 17:07:22.978'),
('5a7602bd-b9ca-47bd-a7c4-054f87cd7502','sandeepkumarjha50@gmail.com','Your Stockanize login code: 497157','Your Stockanize one-time login code is 497157. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 12:26:06.314','2026-08-15 12:26:06.003'),
('5ec9102f-ecb8-4699-8d29-e57578448cea','divagra1212@gmail.com','New stock added at Sandeep Warehouse ','Stock STK-000008: ABC (200 cartons) added.','SENT',NULL,'2026-08-20 08:58:27.457','2026-08-20 08:58:27.139'),
('5ed0f786-e3d3-4738-9e40-0a59223d1764','sandeepkumarjha50@gmail.com','Your Stockanize login code: 755167','Your Stockanize one-time login code is 755167. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 12:34:46.213','2026-08-15 12:34:46.037'),
('661d0aab-d66a-43b3-8a05-26f805d41ab1','guptadivyanshu877@gmail.com','Your Stockanize login code: 260025','Your Stockanize one-time login code is 260025. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-19 13:19:25.606','2026-08-19 13:19:25.296'),
('681d34a6-8f41-40ec-a46c-ad62cb728585','admin@stockanize.com','Your Stockanize login code: 672149','Your Stockanize one-time login code is 672149. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 11:04:24.102','2026-08-04 11:04:23.695'),
('6833115b-ffae-4907-82a4-c0f30ecae5f8','admin@stockanize.com','Your Stockanize login code: 500069','Your Stockanize one-time login code is 500069. It expires in 5 minute(s). Do not share it.','QUEUED',NULL,NULL,'2026-08-18 13:39:34.492'),
('68bab06d-fdbf-4612-9470-e50b732e40b9','divagra1212@gmail.com','New stock added at Sandeep Warehouse ','Stock STK-000002: ABC (100 cartons) added.','SENT',NULL,'2026-08-19 13:20:50.645','2026-08-19 13:20:50.302'),
('691069c3-f485-4d37-857e-2a18666481ce','sandeepkumarjha50@gmail.com','Your Stockanize login code: 197648','Your Stockanize one-time login code is 197648. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 17:56:02.943','2026-08-14 17:55:46.598'),
('6b3efc0c-acb1-47b6-9234-7a7842e6cc6c','sandeepkumarjha50@gmail.com','Your Stockanize login code: 777246','Your Stockanize one-time login code is 777246. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 17:56:02.209','2026-08-14 17:56:01.877'),
('6ed1e9fc-e832-4156-aa08-08a1f04cff1b','divagra1212@gmail.com','Welcome to Reliance-Rahul on Stockanize','Hello Rahul,\nYour account has been created.\nMobile: https://stockanize.com/download\nWeb: https://stockanize.com/customer/login\nEmail: divagra1212@gmail.com\nTemp Password: bQ%y%B4A4b','SENT',NULL,'2026-08-02 17:50:32.568','2026-08-02 17:50:32.131'),
('702fe724-d125-4fc2-9d2a-baa633de05ac','sandeepkumarjha50@gmail.com','Your Stockanize login code: 063029','Your Stockanize one-time login code is 063029. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-13 11:54:20.640','2026-08-13 11:54:20.225'),
('725d196e-006c-4be5-8f5e-604eeaea08df','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 767803','Your Stockanize one-time login code is 767803. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-21 05:17:41.114','2026-08-21 05:17:40.748'),
('731c8591-02e4-4a2e-b4bb-df69b379d51a','sandeepkumarjha50@gmail.com','Your Stockanize login code: 489382','Your Stockanize one-time login code is 489382. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 17:50:32.638','2026-08-14 17:50:32.327'),
('755f822b-d856-47a0-9aac-192573c1a64f','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 977417','Your Stockanize one-time login code is 977417. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-25 06:36:12.561','2026-08-25 06:36:05.717'),
('7709ca8f-a428-46e5-a7d9-b70b18ca6516','arabindajena79@gmail.com','Your Stockanize login code: 120754','Your Stockanize one-time login code is 120754. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-18 17:27:10.565','2026-08-18 17:27:05.242'),
('7f983b02-cd17-4ff3-a5ba-072c48552378','arabindajena79@gmail.com','Your Stockanize login code: 215762','Your Stockanize one-time login code is 215762. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-18 17:29:55.833','2026-08-18 17:29:55.525'),
('81852237-1a98-46a3-b3f2-40116523ffa1','admin@stockanize.com','Your Stockanize login code: 469012','Your Stockanize one-time login code is 469012. It expires in 5 minute(s). Do not share it.','FAILED','Invalid login: 535-5.7.8 Username and Password not accepted. For more information, go to\n535 5.7.8  https://support.google.com/mail/?p=BadCredentials 5a478bee46e88-3153dd9be04sm27130592eec.9 ',NULL,'2026-08-02 17:06:46.430'),
('82fb65c1-f5ff-45ba-8f46-3c3220e44ff0','admin@stockanize.com','Your Stockanize login code: 957834','Your Stockanize one-time login code is 957834. It expires in 5 minute(s). Do not share it.','QUEUED',NULL,NULL,'2026-08-18 13:56:37.759'),
('86109ae2-0963-41b6-a60b-ddf158c36f1e','divagra1212@gmail.com','Your Stockanize login code: 933291','Your Stockanize one-time login code is 933291. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 09:16:01.244','2026-08-04 09:16:00.911'),
('87436ace-4254-4b56-ad69-ecdf41f89e42','sandeepkumarjha50@gmail.com','Your Stockanize login code: 185711','Your Stockanize one-time login code is 185711. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 07:31:48.210','2026-08-15 07:31:47.818'),
('8a33d66c-c89a-4419-9979-58e305468089','sandeepkumarjha50@gmail.com','New stock added at Mumbai Jha Warehouse ','Stock STK-000001: ABC (40 cartons) added.','SENT',NULL,'2026-08-19 11:42:42.519','2026-08-19 11:42:42.122'),
('8ae28246-9f71-4945-93fa-8f843f26d5d6','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 072500','Your Stockanize one-time login code is 072500. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-25 12:29:43.863','2026-08-25 12:29:43.207'),
('8b52606f-f25c-4c20-898e-e706d57e9784','divagra1212@gmail.com','Your Stockanize login code: 094719','Your Stockanize one-time login code is 094719. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 10:37:44.127','2026-08-04 10:37:43.581'),
('8ba8a0a8-be70-4c44-a7d3-da322203cf14','sandeepkumarjha50@gmail.com','New stock added at Mumbai Jha Warehouse ','Stock STK-000009: ABC (100 cartons) added.','SENT',NULL,'2026-08-21 07:17:43.705','2026-08-21 07:17:43.382'),
('8ed7ff40-1f49-42dc-a7c4-e2fd28d7cc9f','guptadivyanshu877@gmail.com','Your Stockanize login code: 306761','Your Stockanize one-time login code is 306761. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-02 17:47:29.908','2026-08-02 17:47:29.593'),
('92490369-05b7-41b9-bae8-555753161aa9','admin@stockanize.com','Your Stockanize login code: 042286','Your Stockanize one-time login code is 042286. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-18 15:08:32.486','2026-08-18 15:08:27.307'),
('9558537a-b5fe-4d7a-b1b8-ef3041e06262','admin@stockanize.com','Your Stockanize login code: 258425','Your Stockanize one-time login code is 258425. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-18 14:47:11.638','2026-08-18 14:47:11.325'),
('98444047-4e86-4efb-83ea-427aa04c37c4','sandeepkumarjha50@gmail.com','Your Stockanize login code: 014931','Your Stockanize one-time login code is 014931. It expires in 5 minute(s). Do not share it.','FAILED','Invalid login: 454 4.7.0 Temporary authentication failure: Connection lost to authentication server',NULL,'2026-08-13 10:36:36.605'),
('9ca31751-41db-46b7-a7c5-941922788fd7','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 402734','Your Stockanize one-time login code is 402734. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-21 07:15:50.983','2026-08-21 07:15:50.592'),
('9cce5804-08a4-4aba-a3f0-c6fa39303847','admin@stockanize.com','Your Stockanize login code: 886461','Your Stockanize one-time login code is 886461. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 09:39:00.843','2026-08-04 09:38:55.466'),
('9f874f5b-d084-4a7f-8450-3d1d2ac6a90e','sandeepkumarjha50@gmail.com','Your Stockanize login code: 110076','Your Stockanize one-time login code is 110076. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-07 12:04:21.133','2026-08-07 12:04:05.765'),
('9fca289c-8935-47e4-9af1-c5b8f84e27e8','sandeepkumarjha50@gmail.com','Your Stockanize login code: 036342','Your Stockanize one-time login code is 036342. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 07:41:41.888','2026-08-15 07:41:41.556'),
('a0e75c6a-d5ba-4ad4-911c-2e9b1fb9b75a','sandeepkumarjha50@gmail.com','New stock added at Mumbai Jha Warehouse ','Stock STK-000006: ABC (100 cartons) added.','SENT',NULL,'2026-08-19 15:38:39.829','2026-08-19 15:38:35.215'),
('a21f5b31-db7d-44de-b15f-91a57de781d6','sandeepkumarjha50@gmail.com','Your Stockanize login code: 016243','Your Stockanize one-time login code is 016243. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-24 18:41:11.049','2026-08-24 18:41:10.780'),
('a41985dc-2d27-4212-a08f-c9c2bd100f65','admin@stockanize.com','Your Stockanize login code: 958483','Your Stockanize one-time login code is 958483. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-20 08:54:05.750','2026-08-20 08:54:05.144'),
('a4bf8570-973c-4896-8c78-51d43080b92f','sandeepkumarjha50@gmail.com','Your Stockanize login code: 927754','Your Stockanize one-time login code is 927754. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 12:08:10.283','2026-08-15 12:08:09.967'),
('a6383b47-003e-4116-8e6c-f88706145ddb','sandeepkumarjha50@gmail.com','Welcome to Relaince Jio on Stockanize','Hello Ram,\nYour account has been created.\nMobile: https://stockanize.com/download\nWeb: https://stockanize.com/customer/login\nEmail: sandeepkumarjha50@gmail.com\nTemp Password: 98kYfjYH!g','SENT',NULL,'2026-08-04 10:56:36.543','2026-08-04 10:56:36.108'),
('a6ec4a6e-d0c3-48a2-a68d-52c6926367bb','sandeepkumarjha50@gmail.com','Your Stockanize login code: 743517','Your Stockanize one-time login code is 743517. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 17:22:00.748','2026-08-14 17:21:45.386'),
('a77e584c-49c2-4bed-92d4-60b9b3642587','guptadivyanshu877@gmail.com','Your Stockanize login code: 720684','Your Stockanize one-time login code is 720684. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-02 18:51:33.747','2026-08-02 18:51:33.396'),
('a9dfe415-8489-424f-9a9c-18f889d4bc92','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 443567','Your Stockanize one-time login code is 443567. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-21 05:45:14.593','2026-08-21 05:45:14.152'),
('ac2fc99b-2df1-4edf-a3af-2ac8c6233ec8','sandeepkumarjha50@gmail.com','Your Stockanize login code: 788779','Your Stockanize one-time login code is 788779. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 10:44:38.236','2026-08-15 10:44:22.621'),
('ad75ca69-bef7-4bc4-9725-60f5f792e331','sandeepkumarjha50@gmail.com','Your Stockanize login code: 725953','Your Stockanize one-time login code is 725953. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 10:42:49.565','2026-08-06 10:42:49.258'),
('addbf922-2f89-4aba-ae15-1a1525d1d2f1','sandeepkumarjha50@gmail.com','Your Stockanize login code: 536199','Your Stockanize one-time login code is 536199. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-13 10:15:12.884','2026-08-13 10:15:12.485'),
('ae1cba51-6acb-413c-a088-e42499c974d3','guptadivyanshu877@gmail.com','Your Stockanize login code: 219016','Your Stockanize one-time login code is 219016. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-02 18:46:55.576','2026-08-02 18:46:55.152'),
('af59ec53-0e4f-457b-8e54-603fa7921567','sandeepkumarjha50@gmail.com','Your Stockanize login code: 543075','Your Stockanize one-time login code is 543075. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 10:28:03.104','2026-08-06 10:28:02.795'),
('af66deef-4a41-4441-8137-ed0c649a2989','admin@stockanize.com','Your Stockanize login code: 353059','Your Stockanize one-time login code is 353059. It expires in 5 minute(s). Do not share it.','QUEUED',NULL,NULL,'2026-08-18 14:00:16.107'),
('b2863201-1368-4c58-b183-739a0f20fdd3','sandeepkumarjha50@gmail.com','Your Stockanize login code: 271400','Your Stockanize one-time login code is 271400. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 17:46:39.508','2026-08-14 17:46:39.021'),
('b28ceef0-35a1-425c-827a-333e0900d858','sandeepkumarjha50@gmail.com','Your Stockanize login code: 908619','Your Stockanize one-time login code is 908619. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 12:06:20.713','2026-08-15 12:06:20.481'),
('b47b247d-e360-459f-aed6-9f74159451ed','sandeepkumarjha50@gmail.com','Your Stockanize login code: 703719','Your Stockanize one-time login code is 703719. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 17:51:09.046','2026-08-06 17:51:03.657'),
('b48b768a-73bd-4fa6-b7eb-250ea76566a0','sandeepkumarjha50@gmail.com','Your Stockanize login code: 625782','Your Stockanize one-time login code is 625782. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 10:51:32.646','2026-08-06 10:51:32.156'),
('b8d498e1-4b86-4d8a-a6e7-dd3d714e41e2','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 033422','Your Stockanize one-time login code is 033422. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-25 09:47:57.046','2026-08-25 09:47:56.630'),
('bc21047c-4683-437f-8bee-ec16629e4647','sandeepkumarjha50@gmail.com','Your Stockanize login code: 904455','Your Stockanize one-time login code is 904455. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 12:14:06.048','2026-08-15 12:14:05.692'),
('bf9c1935-c7fa-42ec-b3c7-dbbbe30c3118','admin@stockanize.com','Your Stockanize login code: 033757','Your Stockanize one-time login code is 033757. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 16:55:50.868','2026-08-04 16:55:49.302'),
('c0691045-0b41-4268-80a0-a2f167deace8','sandeepkumarjha50@gmail.com','New stock added at Mumbai Jha Warehouse ','Stock STK-000007: ABC (100 cartons) added.','SENT',NULL,'2026-08-19 15:45:24.637','2026-08-19 15:45:10.255'),
('c8cb492c-1ecd-4c7c-9519-7f566c1c23ad','admin@stockanize.com','Your Stockanize login code: 356414','Your Stockanize one-time login code is 356414. It expires in 5 minute(s). Do not share it.','QUEUED',NULL,NULL,'2026-08-18 13:57:07.336'),
('ca24f5e3-d9f0-498c-aacc-cab0bdf99cd5','sandeepkumarjha50@gmail.com','Your Stockanize login code: 819706','Your Stockanize one-time login code is 819706. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 08:51:44.962','2026-08-06 08:51:05.754'),
('cdfa8c25-8de3-4298-a5d7-2974f2fc5588','sandeepkumarjha50@gmail.com','Your Stockanize login code: 686656','Your Stockanize one-time login code is 686656. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 12:32:48.801','2026-08-15 12:32:48.465'),
('ce7b1aad-da2e-4aa7-913a-849ad4eca686','sandeepkumarjha50@gmail.com','Your Stockanize login code: 496065','Your Stockanize one-time login code is 496065. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 17:22:02.122','2026-08-14 17:22:01.703'),
('d2a5415a-e4a7-41d4-b2d5-88dd80e69fab','guptadivyanshu877@gmail.com','Your Stockanize login code: 622606','Your Stockanize one-time login code is 622606. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-02 18:47:48.156','2026-08-02 18:47:47.855'),
('d2d1e509-2ca1-4cbc-bf7b-b24fd411d4b5','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 588763','Your Stockanize one-time login code is 588763. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-24 18:37:56.937','2026-08-24 18:37:56.238'),
('d49247b5-9af4-4abf-a444-646d40e06dd0','sandeepkumarjha50@gmail.com','Your Stockanize login code: 652002','Your Stockanize one-time login code is 652002. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-13 10:32:23.662','2026-08-13 10:32:18.283'),
('d633442d-ea83-4367-9b23-22a1e1b64faf','sandeepkumarjha50@gmail.com','New stock added at Mumbai Jha Warehouse ','Stock STK-000004: ABC (100 cartons) added.','SENT',NULL,'2026-08-19 15:22:23.952','2026-08-19 15:22:20.380'),
('d726fedf-9ace-4b57-8346-90452874b623','admin@stockanize.com','Your Stockanize login code: 687009','Your Stockanize one-time login code is 687009. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-04 10:44:30.336','2026-08-04 10:44:24.956'),
('d83e8ccc-e82d-47df-9de8-e29e1c337637','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 612001','Your Stockanize one-time login code is 612001. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-24 11:09:31.898','2026-08-24 11:09:31.443'),
('d8707a25-a39b-4452-a3af-58400cc85c8b','sandeepkumarjha50@gmail.com','Your Stockanize login code: 159730','Your Stockanize one-time login code is 159730. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 17:57:03.633','2026-08-14 17:57:03.305'),
('d8f9d3cc-8eb3-4bd6-a0f3-494f108b92dd','sandeepkumarjha50@gmail.com','Your Stockanize login code: 478476','Your Stockanize one-time login code is 478476. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 17:56:33.476','2026-08-14 17:55:34.154'),
('d9d0d1a8-4956-4eb8-9fd8-d5cd29a8afd1','sandeepkumarjha50@gmail.com','Your Stockanize login code: 643059','Your Stockanize one-time login code is 643059. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-07 12:04:21.732','2026-08-07 12:04:21.540'),
('da9e6977-14d9-40cd-a622-b3a84ec1314d','sandeepkumarjha50@gmail.com','Your Stockanize login code: 416887','Your Stockanize one-time login code is 416887. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 12:12:38.480','2026-08-15 12:12:38.141'),
('dbbc0278-e405-4e50-9e77-ddbe6d0fb0b7','sandeepkumarjha50@gmail.com','Your Stockanize login code: 243589','Your Stockanize one-time login code is 243589. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-13 10:38:51.479','2026-08-13 10:38:51.143'),
('dc0146f9-2b02-4702-9476-fe3d54069ccd','sandeepkumarjha50@gmail.com','Your Stockanize login code: 153441','Your Stockanize one-time login code is 153441. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 12:34:58.671','2026-08-14 12:34:43.172'),
('dd5f7791-5ae2-4293-9b62-4f61a001921e','admin@stockanize.com','Your Stockanize login code: 269102','Your Stockanize one-time login code is 269102. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-19 13:08:22.765','2026-08-19 13:08:22.464'),
('df0f6a49-57ee-4aab-bf3b-fb70facf7b21','guptadivyanshu877@gmail.com','Your Stockanize login code: 079743','Your Stockanize one-time login code is 079743. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-20 19:18:35.526','2026-08-20 19:18:35.015'),
('dfa06c94-c74e-43ba-8326-b25419094038','sandeepkumarjha50@gmail.com','Your Stockanize login code: 244132','Your Stockanize one-time login code is 244132. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 16:32:11.840','2026-08-14 16:32:11.448'),
('e0b508ec-d81b-4877-9bb8-57232fb4f045','arabindajena79@gmail.com','Your Stockanize login code: 687802','Your Stockanize one-time login code is 687802. It expires in 5 minute(s). Do not share it.','QUEUED',NULL,NULL,'2026-08-18 10:24:22.405'),
('e93be62e-8784-4445-af1d-8498bd0eb71b','sandeepkumarjha50@gmail.com','Your Stockanize login code: 884811','Your Stockanize one-time login code is 884811. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 10:31:55.038','2026-08-06 10:31:54.577'),
('ec127f78-1a31-41a9-9168-9d1ce744335d','sandeepkumarjha50@gmail.com','New stock added at Mumbai Jha Warehouse ','Stock STK-000003: ABC (100 cartons) added.','SENT',NULL,'2026-08-19 14:37:26.796','2026-08-19 14:37:26.441'),
('edb08711-8a96-4ce4-b7e1-ed5b9dd836ea','sandeepkumarjha50@gmail.com','Your Stockanize login code: 904226','Your Stockanize one-time login code is 904226. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 10:46:02.731','2026-08-15 10:46:02.417'),
('edfbc225-7175-4cdb-83d0-36603adcc388','sandeepkumarjha50@gmail.com','Your Stockanize login code: 470469','Your Stockanize one-time login code is 470469. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-14 12:34:56.263','2026-08-14 12:34:55.923'),
('eeebb713-f590-4ac4-b181-c57ef569f57f','admin@stockanize.com','Your Stockanize login code: 659029','Your Stockanize one-time login code is 659029. It expires in 5 minute(s). Do not share it.','FAILED','Invalid login: 535-5.7.8 Username and Password not accepted. For more information, go to\n535 5.7.8  https://support.google.com/mail/?p=BadCredentials 5a478bee46e88-3153e18e114sm47553551eec.28',NULL,'2026-08-02 17:12:38.991'),
('ef210fd1-6f53-486d-af2d-ba7780c0cf51','sandeepkumarjha50@gmail.com','Your Stockanize login code: 695279','Your Stockanize one-time login code is 695279. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-15 11:53:36.598','2026-08-15 11:53:36.121'),
('ef6ff87e-3629-4a2c-aebd-105dc4ff2bd2','admin@stockanize.com','Your Stockanize login code: 363965','Your Stockanize one-time login code is 363965. It expires in 5 minute(s). Do not share it.','FAILED','Invalid login: 535-5.7.8 Username and Password not accepted. For more information, go to\n535 5.7.8  https://support.google.com/mail/?p=BadCredentials 5a478bee46e88-3153e06fe9fsm26734755eec.25',NULL,'2026-08-02 17:06:16.007'),
('f79beb7e-52c7-406e-af21-fabdbfdcf536','sandeepkumarjha50@gmail.com','Your Stockanize login code: 967963','Your Stockanize one-time login code is 967963. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-13 14:55:16.418','2026-08-13 14:55:15.953'),
('f83e4167-6144-4867-8272-b5cb3ad202c7','sandeepkumarjha94@yahoo.com','Your Stockanize login code: 496994','Your Stockanize one-time login code is 496994. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-25 15:56:27.550','2026-08-25 15:56:26.905'),
('f8fbe4ab-2478-4fb9-a4d9-92a88ba573a2','arabindajena79@gmail.com','Your Stockanize login code: 152874','Your Stockanize one-time login code is 152874. It expires in 5 minute(s). Do not share it.','FAILED','Invalid login: 535-5.7.8 Username and Password not accepted. For more information, go to\n535 5.7.8  https://support.google.com/mail/?p=BadCredentials 5a478bee46e88-3153dd9c96asm30454685eec.7 ',NULL,'2026-08-02 17:00:24.846'),
('fa5c237e-fdd2-467b-be1f-beed58ce2c12','admin@stockanize.com','Your Stockanize login code: 036788','Your Stockanize one-time login code is 036788. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-18 14:46:32.119','2026-08-18 14:46:31.725'),
('fa751dee-b1ec-4e9d-8495-99cd52d7fbbf','rahult301@gmail.com','Welcome to Stockanize WMS — Mumbai Warehouse','Welcome to Stockanize WMS — Mumbai Warehouse\nLogin: https://stockanize.com/warehouse/login\nEmail: rahult301@gmail.com\nTemporary Password: F&n5vcNTf#\nPlease change your password after login.','SENT',NULL,'2026-08-04 17:02:25.474','2026-08-04 17:02:24.849'),
('fc2eaf03-7619-4c4e-808d-3f2a45be3996','sandeepkumarjha50@gmail.com','Your Stockanize login code: 117174','Your Stockanize one-time login code is 117174. It expires in 5 minute(s). Do not share it.','SENT',NULL,'2026-08-06 08:51:26.836','2026-08-06 08:51:26.491'),
('fd8313de-64aa-4971-81d4-41c529a3481f','sandeepkumarjha50@gmail.com','New stock added at Mumbai Jha Warehouse ','Stock STK-000005: ABC (100 cartons) added.','SENT',NULL,'2026-08-19 15:33:39.245','2026-08-19 15:33:33.927');
/*!40000 ALTER TABLE `email_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `email_otps`
--

DROP TABLE IF EXISTS `email_otps`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_otps` (
  `id` varchar(191) NOT NULL,
  `challenge_id` varchar(191) NOT NULL,
  `user_id` varchar(191) NOT NULL,
  `purpose` enum('LOGIN') NOT NULL DEFAULT 'LOGIN',
  `otp_hash` varchar(191) NOT NULL,
  `attempts` int(11) NOT NULL DEFAULT 0,
  `max_attempts` int(11) NOT NULL DEFAULT 3,
  `status` enum('PENDING','VERIFIED','EXPIRED','CONSUMED','INVALIDATED') NOT NULL DEFAULT 'PENDING',
  `expires_at` datetime(3) NOT NULL,
  `resend_available_at` datetime(3) NOT NULL,
  `last_sent_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `verified_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `ip` varchar(191) DEFAULT NULL,
  `user_agent` varchar(191) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email_otps_challenge_id_key` (`challenge_id`),
  KEY `email_otps_user_id_idx` (`user_id`),
  KEY `email_otps_status_idx` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `email_otps`
--

LOCK TABLES `email_otps` WRITE;
/*!40000 ALTER TABLE `email_otps` DISABLE KEYS */;
INSERT INTO `email_otps` VALUES
('008703dc-8a7d-4c78-b007-8f945c1344d4','b028705f-63b3-4df3-a014-746a03b29a8b','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$P4Uw4EhDLqY1CF7BYUyrmuWCtyovRDf9MO.1.pkWGEjw0xbIu.00K',0,10,'CONSUMED','2026-08-06 10:43:43.618','2026-08-06 10:39:43.618','2026-08-06 10:38:43.618','2026-08-06 10:39:08.076','2026-08-06 10:38:43.619','110.172.175.243','okhttp/4.12.0'),
('0098ba34-fcf8-4c4a-baa0-94382d484bb4','af00709a-1cc5-4d19-af29-339c9aa00b28','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$v/8bdgdfbGxhNQSXxWiE3uCmGiT3j2q8jftmAl796kVu0ygz3188C',0,3,'INVALIDATED','2026-08-14 18:02:03.302','2026-08-14 17:58:03.302','2026-08-14 17:57:03.302',NULL,'2026-08-14 17:57:03.304','110.172.175.243','okhttp/4.12.0'),
('00b5718b-a7c7-4f69-8708-18c79ce574c8','e523aabd-59dd-4903-a1b0-c6bc2b326183','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$4qcUgZtnRh3JHQGxFpL9ZO8.XCnqJhb8zojmsyESJ6pKDf1bz.Qlu',0,3,'INVALIDATED','2026-08-18 13:44:34.489','2026-08-18 13:40:34.489','2026-08-18 13:39:34.489',NULL,'2026-08-18 13:39:34.490','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('028eca1a-4cd5-4c70-a9b8-2e4c1be475a0','e864ce90-1dcc-42b3-a434-3c9f5684f456','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$1iuF2PJSqy27rTTIW7X6P.J1cIDEJ9dLy9TEj6HrxEumIymISPQS2',0,3,'INVALIDATED','2026-08-15 12:04:00.955','2026-08-15 12:00:00.955','2026-08-15 11:59:00.955',NULL,'2026-08-15 11:59:00.956','110.172.175.243','okhttp/4.12.0'),
('037641db-1a6e-48b4-ba09-8a5922693641','1839b7a1-2447-4926-a583-d6233d34eab1','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$dFQoi251ywp/od1tZnGSvO0D9ux82bJgdBnh3x1mIbHXYhY27t8fy',0,3,'INVALIDATED','2026-08-25 04:44:54.513','2026-08-25 04:40:54.513','2026-08-25 04:39:54.513',NULL,'2026-08-25 04:39:54.513','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('0772044b-05f7-416a-858f-6d729a091726','a2684072-0a07-4860-84b7-31591b2d8560','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$4zTqC5KiG0l0VAyA/YTd0eP4pMlOZ4vR8j0fEszzQknhB4E5sIMmu',0,3,'INVALIDATED','2026-08-14 17:56:11.142','2026-08-14 17:52:11.142','2026-08-14 17:51:11.142',NULL,'2026-08-14 17:51:11.143','110.172.175.243','okhttp/4.12.0'),
('08390ab6-4925-479e-ae5b-7a86782fd255','ed915b50-ba8f-4aff-b492-f491ea19efc6','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$E3/4yQUDlzZSKW/MKkEjiuh/3XJxoZNENLaezwZHbX.dWv4ztfgaW',0,3,'CONSUMED','2026-08-25 16:14:46.779','2026-08-25 16:10:46.779','2026-08-25 16:09:46.779','2026-08-25 16:10:26.500','2026-08-25 16:09:46.780','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('083b19ad-3996-4b2b-a0d6-c4fc39817909','5b6debf5-90a4-4035-b900-cba0381f8c89','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$0LYEtSPRvakNGtXygGMG3uTqhrMHNnDyqeTrbWdqJv4P86joBQKPy',0,3,'CONSUMED','2026-08-06 08:56:26.488','2026-08-06 08:52:26.488','2026-08-06 08:51:26.488','2026-08-06 08:51:51.154','2026-08-06 08:51:26.489','110.172.175.243','okhttp/4.12.0'),
('0bacae91-3f08-4705-aa27-6276c2333ebf','b5536df6-af1d-47e9-9315-1d7544363608','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$dopy0xVSOVquGjDm5652De5VbG5vnc/iwK3HFoE0JzqZwwXtz31aG',0,3,'INVALIDATED','2026-08-18 14:02:07.334','2026-08-18 13:58:07.334','2026-08-18 13:57:07.334',NULL,'2026-08-18 13:57:07.335','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('0bc2fc2d-d110-4f78-830d-9e60fdfca113','3ec5ed45-5134-4a5a-9d85-1941971f1024','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$PHGBnCfl2bpYbQcWmP7HaeRyYWOPgEf5dPSba.M06PYf8Yti05166',0,3,'CONSUMED','2026-08-07 12:09:21.537','2026-08-07 12:05:21.537','2026-08-07 12:04:21.537','2026-08-07 12:04:45.459','2026-08-07 12:04:21.538','110.172.175.243','okhttp/4.12.0'),
('0c1ef307-a9ac-441e-973f-a2ded4507ce2','98c86f76-a745-4324-be35-c13d8a38bb1f','1f4eb699-7bd7-4973-a83e-6003c41af65d','LOGIN','$2a$10$tvtC5cf9QjqaCizw8jYEnuYHwj6KNeF/wsFxVjuKSO78WS/oqMzTe',0,3,'INVALIDATED','2026-08-04 09:21:00.908','2026-08-04 09:17:00.908','2026-08-04 09:16:00.908',NULL,'2026-08-04 09:16:00.909','34.232.9.233','PostmanRuntime/7.56.0'),
('11b9daaa-d08e-4e31-8b94-febe354e37e4','88416a17-6ea0-426e-be01-c108360c718f','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$JuQ.tbhpkOxKcXfPwmeNqu5VyzHQwtJ0qR/yj7nxNOFRAYZH604b.',0,3,'INVALIDATED','2026-08-12 15:45:22.700','2026-08-12 15:41:22.700','2026-08-12 15:40:22.700',NULL,'2026-08-12 15:40:22.701','106.219.192.206','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('12008485-b1a2-4998-a6cf-ca85563eb285','b44b09fc-8a9f-4cd6-a1b1-77d2bd5f6a85','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$DdmqjmQq6UUxL6pc3Cw0a.OjHIQoKHIvRedzOsF5B7Zat9X6CBCN2',0,3,'CONSUMED','2026-08-04 17:26:17.874','2026-08-04 17:22:17.874','2026-08-04 17:21:17.874','2026-08-04 17:22:01.567','2026-08-04 17:21:17.875','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('120d5262-9a9d-46c1-b6ef-86ba8239b675','be37162a-2e9a-43a8-8ef4-15cbca872327','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$QJeZ/XbGrhlgWdTS/vsvWerOUiC3JFA3UopKWgi4RqlorD2v8km2.',0,3,'CONSUMED','2026-08-02 17:43:23.299','2026-08-02 17:39:23.299','2026-08-02 17:38:23.299','2026-08-02 17:38:49.106','2026-08-02 17:38:23.300','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('151a7eb3-e76c-4907-a663-57f3591355da','62d01b2c-a104-4884-bc96-967077f05911','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$JklxdNBs68TkUU8skr/NXeM6Ia7vyrspyqlNqo/GUyPzsZQAV5D9e',0,3,'CONSUMED','2026-08-25 16:01:26.902','2026-08-25 15:57:26.902','2026-08-25 15:56:26.902','2026-08-25 15:57:10.505','2026-08-25 15:56:26.903','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('15540165-51d8-4a12-88e2-537ef4ddcec8','8a8dce68-481f-4617-a562-68d867cbb6a0','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$ZwwqdJzrYXLOxC2yy7PbEu9IJRV0xpHZnwqzi1oT8ftw80WKlmZ9m',0,3,'INVALIDATED','2026-08-20 16:50:29.863','2026-08-20 16:46:29.863','2026-08-20 16:45:29.863',NULL,'2026-08-20 16:45:29.863','223.185.43.0','okhttp/4.12.0'),
('1660b9a3-f9b9-4bd1-afbe-829d414803ff','59bc1f72-9eae-4a1e-b384-712da84c3c90','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$QS7qaA556.tiEXfayFeYjeWosnXD3ckWBskmVOt9.QorAu0equ4Ae',1,3,'INVALIDATED','2026-08-15 12:37:48.463','2026-08-15 12:33:48.463','2026-08-15 12:32:48.463',NULL,'2026-08-15 12:32:48.463','110.172.175.243','okhttp/4.12.0'),
('182c2810-851e-455c-8920-6af55936b763','28df845c-097f-42a3-bf04-30a34e30a723','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$NfiwJDiwcw7.4DbBA8xt..yXtxBReBO.iDQo07aydenEL8/0iJxgm',0,3,'CONSUMED','2026-08-25 09:52:56.626','2026-08-25 09:48:56.626','2026-08-25 09:47:56.626','2026-08-25 09:48:58.608','2026-08-25 09:47:56.627','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('1a5dd34d-2096-4d51-b158-eba98f2f482d','545b032c-0272-4213-b037-fc7a9847f963','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$ITjI1H1eEgeymKGwy3aCLO6Tm0e7tJF3oRur7tU1kWlLbDJdsBn3.',0,3,'CONSUMED','2026-08-04 10:49:24.953','2026-08-04 10:45:24.953','2026-08-04 10:44:24.953','2026-08-04 10:46:09.456','2026-08-04 10:44:24.954','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('1c43f3b5-00e3-42d3-a5c6-90a6d679514b','d800025a-c18c-4123-8083-236274ce6349','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$4kMCIE4K4vOB1/ggwxfCROrnTdlPobQO1lAzgT8Rg879.FsnqwA7.',0,3,'CONSUMED','2026-08-11 10:54:53.099','2026-08-11 10:50:53.099','2026-08-11 10:49:53.099','2026-08-11 10:50:20.614','2026-08-11 10:49:53.100','110.172.175.243','okhttp/4.12.0'),
('1f7d116b-c064-4b2e-aeb8-8354477ecc91','b97ad0c5-bdbd-48a9-a3bf-f33595b8a9bb','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$Ah/VAkPxAVD.BDHxfDHE2eOtfaOzxCOiPOKuMLCSp50thS6rr1JV2',0,3,'CONSUMED','2026-08-06 10:56:32.153','2026-08-06 10:52:32.153','2026-08-06 10:51:32.153','2026-08-06 10:52:13.584','2026-08-06 10:51:32.154','110.172.175.243','okhttp/4.12.0'),
('205082e8-a722-448c-a270-36a5bc643a82','e62c7b30-5f3f-426a-863d-37eeee932b01','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$4R3Wq/VZSW5vCc.mZxebNuLWYqdnAtHsR8MZEz.o3dxOEf0qpWpsO',0,3,'CONSUMED','2026-08-04 10:41:33.977','2026-08-04 10:37:33.977','2026-08-04 10:36:33.977','2026-08-04 10:37:41.223','2026-08-04 10:36:33.978','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('2291f628-5ad3-4b36-9c62-0fdde4343f50','65fb8bea-f075-4a68-b4bf-a849dd832c5a','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$eaot.hkaJ9I4Lrws7SGSAOg4c.sf2a0SemKuiITjeXxLEnTwJMvji',2,3,'INVALIDATED','2026-08-06 10:32:01.814','2026-08-06 10:28:01.814','2026-08-06 10:27:01.814',NULL,'2026-08-06 10:27:01.815','110.172.175.243','okhttp/4.12.0'),
('2309a70a-fceb-47ca-80ba-b9c93816a039','d81f1a16-6b4e-4383-94ea-d928ba0983ec','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$ZmRo1plOA7R63eU1awP8DuiSOqAYTtwJ8rd5jlHKSsKr.Bvd4yUNC',0,3,'INVALIDATED','2026-08-15 10:49:37.924','2026-08-15 10:45:37.924','2026-08-15 10:44:37.924',NULL,'2026-08-15 10:44:37.925','110.172.175.243','okhttp/4.12.0'),
('238beddd-2c73-48a6-b66b-c29394966ee1','329054e6-dddc-40ed-a92f-18694f3c50a2','deb6ba59-40a2-4388-ac63-b82bb989a21a','LOGIN','$2a$10$xqusmfKgdt7x8QYceTROMumaKsVgmvN7/.wVXA0XgUnCzGN0XrLqa',0,3,'INVALIDATED','2026-08-02 18:51:55.148','2026-08-02 18:47:55.148','2026-08-02 18:46:55.148',NULL,'2026-08-02 18:46:55.149','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('242e1a9b-9964-438b-a62b-ca8909578ab7','6d53a7a8-2b2c-4955-896b-13b7f6830b45','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$T5K9180FoTAU6Uy4jrAOw.vj95ndW5fZHotpt8Ffz7qwi/pTHSRF2',0,3,'CONSUMED','2026-08-18 16:37:37.894','2026-08-18 16:33:37.894','2026-08-18 16:32:37.894','2026-08-18 16:34:20.932','2026-08-18 16:32:37.895','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('24d677e2-4de4-496f-8804-151a2a66cddf','c388d583-630c-4e67-875b-dcf3adb91159','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$LFxBha6db8oHwkuYKP722ejcBMX1cIaCOhFfcJ9/5fnBbG5yPF/q2',0,3,'INVALIDATED','2026-08-15 12:11:20.478','2026-08-15 12:07:20.478','2026-08-15 12:06:20.478',NULL,'2026-08-15 12:06:20.479','110.172.175.243','okhttp/4.12.0'),
('25fc3a62-c127-4907-b82c-7e276a466728','7d83baf1-836e-46bb-a451-6e9e10dc25f8','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$4ryQoplT4Jf5jATn6Y6TCO.FMmCCm6ZA2S9N2xznl7XaKbRPvOMMO',0,3,'CONSUMED','2026-08-19 11:19:47.620','2026-08-19 11:15:47.620','2026-08-19 11:14:47.620','2026-08-19 11:15:21.690','2026-08-19 11:14:47.621','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('262b2267-9f19-4e9b-8a89-1fd56225a928','c3499af7-f63f-4386-8fdd-76434ccd0f4d','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$N1bVCza4IAzlEWcKCemCTuHYHYE3gek13YUJQJe9VV.7nVAhAzvQu',0,3,'INVALIDATED','2026-08-02 17:17:38.988','2026-08-02 17:13:38.988','2026-08-02 17:12:38.988',NULL,'2026-08-02 17:12:38.989','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('29a8fb94-f6a2-43dd-9a18-696b97602486','4e4e403b-713a-4f7b-bf7f-721a06e28c7d','192a8b18-ec93-45ae-b63d-eb47aad96dd4','LOGIN','$2a$10$o7UQ1pXLjrn8uesuwfD9TuhCVCg/uGxaApcUg6dmWOvO9QfkCpvGO',0,3,'INVALIDATED','2026-08-02 16:58:32.915','2026-08-02 16:54:32.915','2026-08-02 16:53:32.915',NULL,'2026-08-02 16:53:32.916','122.179.88.203','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('2e0024b1-92aa-4580-9e90-f1f1765a41f8','a63a2e90-a8ed-4013-887c-f2d7b06e12c1','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$CSklKenMTtl9pMHKsdYiQOOXU.PTvJKzwoFzicX/Htsz9UkK7o2B.',0,3,'INVALIDATED','2026-08-19 13:12:29.250','2026-08-19 13:08:29.250','2026-08-19 13:07:29.250',NULL,'2026-08-19 13:07:29.251','223.188.21.249','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('2eeaa89d-52dd-4c03-a9d7-ad17aff8163d','597e9935-2d5a-42d3-85e2-68a9b01a4cb9','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$zqQtkeidBGWUeIe.YHgIDeoPNKRa.i.f.wJ.9T0zuNUfGTbbFETse',3,3,'INVALIDATED','2026-08-06 09:46:47.931','2026-08-06 09:42:47.931','2026-08-06 09:41:47.931',NULL,'2026-08-06 09:41:47.932','110.172.175.243','okhttp/4.12.0'),
('35803407-fb0d-4102-8293-9bf663963e2d','18f547a1-e954-4ef2-8389-3da3841d1a6a','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$VbCsBZVc1XcAshgj9cPBIeREI2TM3si8Zf3s/YsYn3ROZW/eOvsh2',0,3,'CONSUMED','2026-08-14 16:18:27.453','2026-08-14 16:14:27.453','2026-08-14 16:13:27.453','2026-08-14 16:14:04.611','2026-08-14 16:13:27.454','110.172.175.243','okhttp/4.12.0'),
('3764fb72-278a-4ee3-93be-458fea02a7e1','df4ca220-af9c-4cd2-b26b-5ff7748647d3','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$pBvSdkxbE.o.GF.N7dIBBOw44UUyve7BKJgSINw8Bk8k9K6mOI/7O',0,3,'CONSUMED','2026-08-13 11:59:20.222','2026-08-13 11:55:20.222','2026-08-13 11:54:20.222','2026-08-13 11:54:48.679','2026-08-13 11:54:20.223','110.172.175.243','okhttp/4.12.0'),
('38c86d2a-fb44-4a98-8cd3-310860fd5308','c21d568c-08ef-40fd-9102-ef12778827b5','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$GsX9KTz9Tr804NU3srXuPuy6VX6EnAXOeVBSB.ga0vaEdumo7o2mS',0,3,'CONSUMED','2026-08-06 10:36:54.574','2026-08-06 10:32:54.574','2026-08-06 10:31:54.574','2026-08-06 10:32:14.581','2026-08-06 10:31:54.575','110.172.175.243','okhttp/4.12.0'),
('39ffa743-f994-4ff9-b3bc-0d52c730ef76','d4f9431d-52dd-4af7-bdc8-d91e3469e44e','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$LhS2ZSNIsQwUG2eJUM0OpuU7BHeT8nr8kB5W.WjgiaMI6Xw.aI5Tm',0,3,'INVALIDATED','2026-08-04 09:43:55.463','2026-08-04 09:39:55.463','2026-08-04 09:38:55.463',NULL,'2026-08-04 09:38:55.464','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('3bff388b-9b4b-4d0d-8287-44623c78cee8','5cada457-7b4b-4f11-b115-140d3a8c53dc','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$4ZalRjnKZw3.0g.VSDaR5ez8HRDC4FSPhxySmkPMmtqHc3cKyui5O',0,3,'INVALIDATED','2026-08-15 12:39:46.035','2026-08-15 12:35:46.035','2026-08-15 12:34:46.035',NULL,'2026-08-15 12:34:46.036','110.172.175.243','okhttp/4.12.0'),
('3c772bfb-de53-446d-b176-c91ed738c16a','aa02209c-8153-4d8c-932b-5165d30c6c41','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$lviXclSbqrqXdsJhHxBfieya81gkVn2SUmpUu/JQMFXV6g5dzukDm',0,3,'INVALIDATED','2026-08-20 21:08:04.542','2026-08-20 21:04:04.542','2026-08-20 21:03:04.542',NULL,'2026-08-20 21:03:04.543','110.172.175.243','okhttp/4.12.0'),
('3d9d7938-1666-42f3-a2bd-82c71ac3dd76','fc6f8c55-478b-4df4-8bd2-d75055ba88f4','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$Ffj55ZnFV4mePZlTuCmcfOMXc462fWvo1PA313eB7lqTBBHZBVjZm',0,3,'CONSUMED','2026-08-04 10:58:37.625','2026-08-04 10:54:37.625','2026-08-04 10:53:37.625','2026-08-04 10:54:02.693','2026-08-04 10:53:37.626','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('3e47c932-450f-42b3-b4f3-69209b939a5f','5b1247ad-3098-4b52-9f78-28d1db4e1c69','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$y5K/t5dRBGls65DwZ49xbuUEChPE9VDThnXE9Yo.ZdLkDOtLEwO92',0,3,'INVALIDATED','2026-08-18 13:55:48.038','2026-08-18 13:51:48.038','2026-08-18 13:50:48.038',NULL,'2026-08-18 13:50:48.040','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('40142266-d253-496d-a624-55e562fc1554','0abc30ef-048d-4ed4-9d37-fa050ee56179','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$p6EM/wdkrAileOJj5Ktx2eF8yONJdg1zkVnQJXzGHGijQwbrsyYMC',0,3,'CONSUMED','2026-08-12 09:23:51.490','2026-08-12 09:19:51.490','2026-08-12 09:18:51.490','2026-08-12 09:19:27.477','2026-08-12 09:18:51.490','106.219.220.78','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('40369fe6-2eb4-4849-9bcb-f5810789066f','ee447389-e1b2-4de9-9150-2c35b7a97970','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$m5ODU9CY/heGSKES/gyTJO8jgPeJ91k0.oQ4JOXDJxIGyuvJe1bIO',0,3,'CONSUMED','2026-08-20 15:08:29.465','2026-08-20 15:04:29.465','2026-08-20 15:03:29.465','2026-08-20 15:06:03.324','2026-08-20 15:03:29.466','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('413f6b7d-1e6e-493f-87bd-a34636f727d8','5b87a2b1-f97b-47f4-9d1f-97cd42bf37b0','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$br0AeVB9CG65RbLvmGO.ZeKc5hMEG07Q47izWVdOMYHjpzE5Ywiq.',0,3,'CONSUMED','2026-08-21 05:50:14.149','2026-08-21 05:46:14.149','2026-08-21 05:45:14.149','2026-08-21 05:45:51.358','2026-08-21 05:45:14.150','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('483ead77-1a30-43c5-ab70-759faf1e7d6c','9ad49f69-3e81-44a4-ab01-1ddf4ded55b7','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$9NjwuYvWhOawfsiUZ6oREuqJ5WTENI0hAJxPn5.vWF42YbjuEO4LW',1,3,'INVALIDATED','2026-08-20 18:28:49.050','2026-08-20 18:24:49.050','2026-08-20 18:23:49.050',NULL,'2026-08-20 18:23:49.051','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('4a0602c0-3fa3-461b-8d49-09b21e88130a','b63008e6-a310-4240-bb1a-7d94f08abf10','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$Sq2KXmCw8UZfm1UY3YujW.8zS5Wqd7KSm2arlX2jYEDawlEc78Kia',0,3,'INVALIDATED','2026-08-04 17:08:00.244','2026-08-04 17:04:00.244','2026-08-04 17:03:00.244',NULL,'2026-08-04 17:03:00.245','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('4b96f99b-4b04-4347-86a7-0806acb60108','a203c4e4-3c43-4298-bf2f-ba88ed5b13db','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$T3LRI9c9AVDC0YubIdcBa.fUiRoMlPck.wGVEQ6PQbo3iGpxJXvdm',0,3,'PENDING','2026-08-25 11:12:32.168','2026-08-25 11:08:32.168','2026-08-25 11:07:32.168',NULL,'2026-08-25 11:07:32.169','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('4ce8a21a-e9b9-4977-b7b9-5f6ab9105038','ccbd1451-88cf-4f12-bd25-9ae43d5100e3','192a8b18-ec93-45ae-b63d-eb47aad96dd4','LOGIN','$2a$10$SZRtHL0WJ8MRY0WFGkKC4O5pSKtRxug8nA0aafj/2YB1N/rFspAQu',0,3,'CONSUMED','2026-08-18 17:34:55.522','2026-08-18 17:30:55.522','2026-08-18 17:29:55.522','2026-08-18 17:30:10.126','2026-08-18 17:29:55.523','203.192.227.83','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('4e4b0868-bf56-4dae-8877-fa371d583cec','109d123b-b4b6-4310-b471-3d7767fbeb17','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$y7snpW2FDzqHbIgrlLQLU.GyZSrtaD7Gj6T45OxYjN.NjPskd.J1i',0,3,'INVALIDATED','2026-08-18 14:52:28.283','2026-08-18 14:48:28.283','2026-08-18 14:47:28.283',NULL,'2026-08-18 14:47:28.283','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('4f1225d0-9a3a-4333-9bf9-cd7eacaa39a2','32cef7f9-c57a-457e-9508-e0a650f6118e','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$T/odRha7DmAuUXYSupBAL.yY4TZ4F9w86rMKQjYF7OXdYJqiKlisy',0,3,'INVALIDATED','2026-08-18 13:58:33.277','2026-08-18 13:54:33.277','2026-08-18 13:53:33.277',NULL,'2026-08-18 13:53:33.278','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('50497522-717c-4b91-a651-783afc2069c3','97cb33a9-cbe3-4d2f-aba2-ab5a0bc82a11','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$gip1SjQXlMTb.hG6rkXp1u7V4vBbkaXTmvcVrrOb58ZfvYKFTQkYa',0,3,'INVALIDATED','2026-08-15 12:13:09.964','2026-08-15 12:09:09.964','2026-08-15 12:08:09.964',NULL,'2026-08-15 12:08:09.965','110.172.175.243','okhttp/4.12.0'),
('511eb5e0-d374-40c7-94c8-3480ce37903a','f304ad0c-22d2-46b4-92b2-bfdddcb2feea','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$5ZATmviBgZAQZpHMcA.aauhTzXl.c9UN4xCNa0HFQnjnW9AWmNFB2',0,3,'CONSUMED','2026-08-20 18:17:04.251','2026-08-20 18:13:04.251','2026-08-20 18:12:04.251','2026-08-20 18:12:26.182','2026-08-20 18:12:04.252','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('513a3c54-e341-438e-a585-a5e80c321207','444943a6-ebb3-4722-bda8-6eaae578311d','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$3edJqhzr/TUJawwJFc2PDudAwl3LGjgf.7vL.iF21vtlo2og.rrxq',0,3,'INVALIDATED','2026-08-15 11:58:36.118','2026-08-15 11:54:36.118','2026-08-15 11:53:36.118',NULL,'2026-08-15 11:53:36.119','110.172.175.243','okhttp/4.12.0'),
('54780861-48c2-4650-b4b6-33a2ec269d60','27978e44-2d6b-4168-949c-2c3083d4f480','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$FVi/vQV1YmXWtX8/dM5iMeOPv79TvstUwOynK68v6VMeKY3t9on/a',0,3,'INVALIDATED','2026-08-15 10:49:22.618','2026-08-15 10:45:22.618','2026-08-15 10:44:22.618',NULL,'2026-08-15 10:44:22.619','110.172.175.243','okhttp/4.12.0'),
('5aa63133-3f16-4877-8c1c-b089a255c1e0','55b7b26f-5a12-41a7-88d8-7fb07b129286','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$VbI4.Iqtm8sqwHqO8i5cjOr98wKgVbHBmb4Mkq9Ze2ba9XI4W.MqG',0,3,'CONSUMED','2026-08-20 18:23:58.069','2026-08-20 18:19:58.069','2026-08-20 18:18:58.069','2026-08-20 18:19:27.318','2026-08-20 18:18:58.070','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('5c9e7adb-c891-4ea9-8314-d0d35f589963','2de8156e-d8f1-4ec6-8ef2-46a2f442e5bd','deb6ba59-40a2-4388-ac63-b82bb989a21a','LOGIN','$2a$10$6rSfKpNLUyW4kM7OJ/OICOwe3nhstkENKON2g48XS4EN4a9O2HNrW',0,3,'CONSUMED','2026-08-02 18:52:47.852','2026-08-02 18:48:47.852','2026-08-02 18:47:47.852','2026-08-02 18:48:42.786','2026-08-02 18:47:47.853','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('61b6ac73-dda0-4fa4-9768-5aed50d703ef','a7a50d0a-a438-43a3-9aab-13ba7853a9b0','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$11AkZVOV6vFjnC9NgDAxE.TUTbM3q/VegISmemw8TH5sUFWQsmqtq',0,3,'CONSUMED','2026-08-18 17:52:03.472','2026-08-18 17:48:03.472','2026-08-18 17:47:03.472','2026-08-18 17:47:50.248','2026-08-18 17:47:03.473','110.172.175.243','Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'),
('643921af-8e67-4e97-b8ec-3d2ed528a96a','74952e06-88c1-425a-955d-bb0fd9a7e204','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$h408PUloLTfMhKeF2L0gYOPZ1u5Nkf6DRKA5CQ5UKlnXoZhk8z7fC',0,3,'CONSUMED','2026-08-04 16:54:25.951','2026-08-04 16:50:25.951','2026-08-04 16:49:25.951','2026-08-04 16:50:08.517','2026-08-04 16:49:25.952','223.185.38.238','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36 Edg/150.0.0.0'),
('675bab8c-8222-429b-bc7d-f34370c8944f','36d01446-f11b-4d39-84ea-f6d88d0475d1','192a8b18-ec93-45ae-b63d-eb47aad96dd4','LOGIN','$2a$10$XyTOaTW9IZZjNNkZ.f8gwus2wkSVJbPQXBcie5Ui.bY2qAYCRXUT2',0,3,'INVALIDATED','2026-08-18 10:18:13.561','2026-08-18 10:14:13.561','2026-08-18 10:13:13.561',NULL,'2026-08-18 10:13:13.563','49.43.7.189','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('6816ad82-054c-4230-9774-653e064cc13f','f70abb1a-df22-4ef3-9fab-d7b674e46be0','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$fTV335.fOdPGrU4D4yAziub8DgWR23oT.CKCXh6//s2IN.bEShHrO',0,3,'CONSUMED','2026-08-21 05:22:40.745','2026-08-21 05:18:40.745','2026-08-21 05:17:40.745','2026-08-21 05:18:44.518','2026-08-21 05:17:40.746','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('68a8d0f5-df0d-43ab-ae9b-25a619a55517','04098167-786d-4112-a9fa-82ec0ef8de61','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$itXf4R/j3C0WavoRmY3vr.Y4QAVYpYjxt7iF9qVouwQw6MX/3/tTK',0,3,'CONSUMED','2026-08-19 07:57:44.088','2026-08-19 07:53:44.088','2026-08-19 07:52:44.088','2026-08-19 07:54:13.363','2026-08-19 07:52:44.089','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('69624ec8-a1ff-445b-9c06-ce30bb477275','8d162e51-fdf3-4c20-b662-2f795cd44676','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$cUa/YCtdan8TU0MvSOU0V.tmv9P/zc7X8fskT.WC.FVOlRXof6d.2',1,3,'INVALIDATED','2026-08-02 17:11:46.427','2026-08-02 17:07:46.427','2026-08-02 17:06:46.427',NULL,'2026-08-02 17:06:46.428','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('69d7e3ce-544e-41bb-b095-b75d4e9f9ac3','fd581b13-7a75-4bf1-a731-7342f4826806','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$h1H7ndNz3dlrGvSguNOzGeak7mOQ8Y.n/PEPvJH93W84iGGJdPr7q',0,3,'INVALIDATED','2026-08-14 16:18:15.487','2026-08-14 16:14:15.487','2026-08-14 16:13:15.487',NULL,'2026-08-14 16:13:15.488','110.172.175.243','okhttp/4.12.0'),
('6b9e48b2-e07e-4db4-8361-7d149c703137','370a7e98-1253-45e9-9dd7-1b1cdf4347c9','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$1weXSmYQ9FXOY/c9.0s8heye5jgbPA8sC2z3Ccqy3u48wmd1C1RoW',0,3,'EXPIRED','2026-08-12 09:12:33.460','2026-08-12 09:08:33.460','2026-08-12 09:07:33.460',NULL,'2026-08-12 09:07:33.461','106.219.220.78','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('6baf9b35-aac8-4cde-ae02-fcacaa2e5670','9255b95d-3188-4ac2-bec0-a82cba448ea7','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$y5x6jS.l2n8jN9xHj5OlT.JBt2mMQcyeAoSYGzUkp8VCLAUiC1lvS',0,3,'INVALIDATED','2026-08-02 16:59:56.387','2026-08-02 16:55:56.387','2026-08-02 16:54:56.387',NULL,'2026-08-02 16:54:56.388','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('6d04ddd1-917b-4e5f-b5ba-3a696d9cb806','d7686932-4c45-4dcc-9b64-975dd1520d30','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$xId1O4jhNAJVqjkfskYBYuncu.F53T8db88VR5FJxuojNC13Wd3mC',0,3,'CONSUMED','2026-08-04 17:00:49.299','2026-08-04 16:56:49.299','2026-08-04 16:55:49.299','2026-08-04 16:56:28.796','2026-08-04 16:55:49.300','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('6d3f39cc-dc28-4bb7-b32f-3c259c348a68','ea491af2-f2f1-4fcb-9fe7-0c5be6ce1af2','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$J/gzEiFjIITLlXBCtdPIoejp8oeE1uH9TdxN/C1CWBzRUnOkVmgau',0,3,'CONSUMED','2026-08-24 18:42:56.234','2026-08-24 18:38:56.234','2026-08-24 18:37:56.234','2026-08-24 18:38:36.480','2026-08-24 18:37:56.235','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('6fa2c1e0-e3a3-43c9-8fa9-585349bfdaae','c51cb33a-0dad-4afc-9846-14cfdf25175c','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$6mjfgURWzmbRgGCNHpKuOe4LIoCx2/2iK7LX7600igs88txI2q0EC',0,3,'INVALIDATED','2026-08-14 17:26:45.383','2026-08-14 17:22:45.383','2026-08-14 17:21:45.383',NULL,'2026-08-14 17:21:45.384','110.172.175.243','okhttp/4.12.0'),
('713f107b-09b2-4d22-b610-0415f8d2e692','82617675-d4b4-4d78-bf1c-777204e1a21f','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$XLZkOxn6SIw/CMK.uRdM1uUVx9q3yEj31npUh51GZW1Vv5FYKs5L.',0,3,'CONSUMED','2026-08-06 10:47:49.255','2026-08-06 10:43:49.255','2026-08-06 10:42:49.255','2026-08-06 10:43:13.937','2026-08-06 10:42:49.256','110.172.175.243','okhttp/4.12.0'),
('72c641a8-3c12-44f9-933f-0ee0e158c75d','6e0b60c4-8fb5-40bd-8623-3b4597f65e84','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$8U9CRiRLIL0AymK665PK9OndfzAn2PLIcNReaj9mbdWtQvshzbUdu',0,3,'INVALIDATED','2026-08-13 10:43:34.639','2026-08-13 10:39:34.639','2026-08-13 10:38:34.639',NULL,'2026-08-13 10:38:34.640','110.172.175.243','okhttp/4.12.0'),
('76f318be-969a-4ab3-951b-c9b475b83c5a','a9b7e768-7ef7-4cca-8720-d361d111c11c','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$E.Mgit32ZTRaPgJbmOZ/3uVXM/SVudfgHVpVYV9.OAUnY9a/DZu3m',0,3,'CONSUMED','2026-08-07 15:47:16.501','2026-08-07 15:43:16.501','2026-08-07 15:42:16.501','2026-08-07 15:45:25.136','2026-08-07 15:42:16.501','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('7aeae474-1798-4126-a40a-132ac00c5951','eb9d5be0-038a-4356-801d-f524e53dce1e','1f4eb699-7bd7-4973-a83e-6003c41af65d','LOGIN','$2a$10$JGnY/QFslGSL5JeDynlZbO6X.p9c8.Q3WFWhRk8dkttiGY1R44oua',0,3,'CONSUMED','2026-08-05 09:52:51.129','2026-08-05 09:48:51.129','2026-08-05 09:47:51.129','2026-08-05 09:50:57.559','2026-08-05 09:47:51.130','52.23.177.192','PostmanRuntime/7.56.0'),
('7c64f712-072c-4002-a158-11f5149f7a5e','004833bd-8b19-40bb-bbf4-024e5df8ac4d','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$mWrvCXiCsPV1BajkEVdOk.VFYd3XPR4WUxYyR36n//5hEkXd9cxou',0,3,'INVALIDATED','2026-08-14 18:00:34.151','2026-08-14 17:56:34.151','2026-08-14 17:55:34.151',NULL,'2026-08-14 17:55:34.152','110.172.175.243','okhttp/4.12.0'),
('7d1d09a4-d20e-49e5-a202-a276dbcff2f3','6dc6c076-a940-446c-a17b-2a950d3a7195','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$aNlLzQWsB6sB4Gyi3GwiGOQFno/bB.1KJ..IaITDsYqkePZQhwAuK',1,3,'INVALIDATED','2026-08-20 18:23:10.832','2026-08-20 18:19:10.832','2026-08-20 18:18:10.832',NULL,'2026-08-20 18:18:10.833','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('7d69ccad-d14c-4c96-a7e6-21ef869b9da7','5bbbf764-c193-4c70-965a-4476e3f4d360','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$iK0YGgUg0Qz76T/o7jQgkuClmcnYkeuTFyQj0LLWREYr8yellvRP6',0,3,'CONSUMED','2026-08-19 13:23:32.574','2026-08-19 13:19:32.574','2026-08-19 13:18:32.574','2026-08-19 13:18:54.239','2026-08-19 13:18:32.575','223.188.21.249','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('7de635e9-0a97-46ba-b4f1-ba7c36a852a7','0713bbd0-8875-47a9-a331-8c101fcbc691','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$kexwp8wDrAfKSnrkkpJzNewlb46RdYs2Vn3fZFonNS0Bm9uwmhxA.',0,3,'INVALIDATED','2026-08-15 07:46:41.554','2026-08-15 07:42:41.554','2026-08-15 07:41:41.554',NULL,'2026-08-15 07:41:41.554','110.172.175.243','okhttp/4.12.0'),
('7fc576a6-7f75-409b-9290-367ad2def89a','1ac34317-5fcb-40c5-aad6-17016674d783','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$Ey.cGUse8v/ce4RcY6bFgOO8EJE.zTiDsvFsZsbTY.ugOjw3ezipy',0,3,'CONSUMED','2026-08-20 09:15:32.438','2026-08-20 09:11:32.438','2026-08-20 09:10:32.438','2026-08-20 09:14:31.188','2026-08-20 09:10:32.439','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('81a9f9a0-ce0d-4577-9daf-371a0cbb4bf9','80c70f7b-3037-42d0-ad7c-b85cf4f9fed3','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$NAoFz6HEgXN5gY5ldwZd..ito0MoT730IsiBfweCeKSxf1ovFPL7e',0,3,'INVALIDATED','2026-08-14 18:01:01.874','2026-08-14 17:57:01.874','2026-08-14 17:56:01.874',NULL,'2026-08-14 17:56:01.875','110.172.175.243','okhttp/4.12.0'),
('82f90f24-0a6d-4a28-9c28-655ab2386053','ec5a8b67-c822-4dba-8551-c43a0b49d9c9','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$2pHhl.z3OwJzypRTa.EfC.DfsTONRLmJEijxJMYOd2TNyBqrTy4Ii',0,3,'INVALIDATED','2026-08-18 14:05:16.103','2026-08-18 14:01:16.103','2026-08-18 14:00:16.103',NULL,'2026-08-18 14:00:16.105','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('85d20b37-207b-46d3-beb8-4d567cf8305a','0918ff87-60cc-4514-807a-920ae7b82f98','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$e8hs3Xge/.xPc4jolebuCeU.tltP32L5cJ5LuTAMc5YSQWLqiCe9e',0,3,'CONSUMED','2026-08-19 11:50:31.873','2026-08-19 11:46:31.873','2026-08-19 11:45:31.873','2026-08-19 11:46:02.542','2026-08-19 11:45:31.874','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('89b1c039-14c4-4007-b33e-b93f1ae3ca8b','e454dd3e-a8ff-4ff8-b7b6-6c688b0de662','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$KBe7HRij3956TcnD60DoDu1VWi8bvgE04Vnt/gZ78dokbdpaE1cp6',0,3,'INVALIDATED','2026-08-15 07:36:47.815','2026-08-15 07:32:47.815','2026-08-15 07:31:47.815',NULL,'2026-08-15 07:31:47.816','110.172.175.243','okhttp/4.12.0'),
('8a77c20b-d1e8-4110-b30d-fa783dc57d5f','59ef1293-baaa-49f1-b762-60dcf5a1fe81','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$DuB.rXES5zVX1qrt/stzVuWi4InTmkkhcYSVGgQYFrkiEM2M.fqLe',0,3,'CONSUMED','2026-08-13 10:43:51.141','2026-08-13 10:39:51.141','2026-08-13 10:38:51.141','2026-08-13 10:39:13.493','2026-08-13 10:38:51.142','110.172.175.243','okhttp/4.12.0'),
('8bd9f519-0b44-416c-bd9a-2ac75ebf3665','04f96c12-0ca6-42d7-b573-e2696398f9c7','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$2O4xBX0/1tExTWTuN4PAOeOuR6.GCboeKu9S7C34/w469E/xJrT/i',2,3,'CONSUMED','2026-08-20 16:50:42.251','2026-08-20 16:46:42.251','2026-08-20 16:45:42.251','2026-08-20 16:46:38.523','2026-08-20 16:45:42.252','223.185.43.0','okhttp/4.12.0'),
('8bedc474-278f-42be-8944-f8a83cd357b4','9b124489-5d5e-42d8-850c-5743c6187f23','deb6ba59-40a2-4388-ac63-b82bb989a21a','LOGIN','$2a$10$/aXxu4E47vMrgYcDk4WiReIRKVI.mDGAYYDCDPH.HLhLqj8o6qW.2',0,3,'CONSUMED','2026-08-19 13:24:25.293','2026-08-19 13:20:25.293','2026-08-19 13:19:25.293','2026-08-19 13:20:15.492','2026-08-19 13:19:25.294','223.188.21.249','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('8df38e90-614b-46a5-8486-e95bfbec6fc9','63be9e0d-1eed-4296-91eb-876823790d12','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$6mY1.FG8Yq23gcmLj82H5.GSUGuc3wjyCI4lEhJwysN/7fDZEXi.y',0,3,'INVALIDATED','2026-08-02 17:11:16.004','2026-08-02 17:07:16.004','2026-08-02 17:06:16.004',NULL,'2026-08-02 17:06:16.005','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('8fe590f5-f976-43d7-999d-14ced483e0bb','0418de94-fc5a-42e8-9d69-6ce280c30ec0','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$tcwKOm/oRmI/EfpnE0nIGu2jzwR/sptqPnydf8rZVpKoPH.RUm.0K',0,3,'INVALIDATED','2026-08-20 21:07:52.973','2026-08-20 21:03:52.973','2026-08-20 21:02:52.973',NULL,'2026-08-20 21:02:52.974','110.172.175.243','okhttp/4.12.0'),
('9204f55d-11b7-44af-8e3e-0ae6e8d7d154','a0509c91-1d35-48ca-b93c-ae77af57832d','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$GxkjKLXyiJkDMS6jKT2OPeow/bSpY9jqWlq4a1SgmC/Xic5oACchC',0,3,'INVALIDATED','2026-08-14 17:52:12.136','2026-08-14 17:48:12.136','2026-08-14 17:47:12.136',NULL,'2026-08-14 17:47:12.137','110.172.175.243','okhttp/4.12.0'),
('92298fab-2dde-4465-ac1b-f9bb0fcf31a7','0ef47c27-c4d7-45fa-919d-da5dfbe83b17','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$lbDuy8VHLaBHDLsKGdN/lObvPOGDi48ZdRKnUslk0s9mgLgJWyVOy',0,3,'INVALIDATED','2026-08-14 12:39:43.169','2026-08-14 12:35:43.169','2026-08-14 12:34:43.169',NULL,'2026-08-14 12:34:43.170','110.172.175.243','okhttp/4.12.0'),
('964e1c57-6758-404a-8cce-9385f9fabb7d','a25d2199-4541-47d7-a1ef-b7175110fbeb','deb6ba59-40a2-4388-ac63-b82bb989a21a','LOGIN','$2a$10$DTT39tC0TMX6OEabOyOHB.RB.Vz6ip1OHP0vs6um3m0Tx6aTgNan6',0,3,'INVALIDATED','2026-08-02 18:56:33.392','2026-08-02 18:52:33.392','2026-08-02 18:51:33.392',NULL,'2026-08-02 18:51:33.393','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('96b95c83-dae1-4880-9322-0547afdfbbb4','42798466-2c32-482b-8352-5eaa5709938a','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$etiinpp.IuAN11.32EglC.Rje66OPVrNqPIlQYPFhrqdMrVYuO1Ra',0,3,'INVALIDATED','2026-08-14 17:27:01.701','2026-08-14 17:23:01.701','2026-08-14 17:22:01.701',NULL,'2026-08-14 17:22:01.702','110.172.175.243','okhttp/4.12.0'),
('9706def4-f00d-40fc-824e-5a6f47b4226a','92c67cdc-c691-4c0f-8581-6dc8b7aa4cbe','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$Si8RP3DrZwhkCvPvv7XCWew0N.XnRhiRK/AQHGQ6jbDQ5.85xQ/Xy',2,3,'CONSUMED','2026-08-14 12:39:55.921','2026-08-14 12:35:55.921','2026-08-14 12:34:55.921','2026-08-14 12:38:06.292','2026-08-14 12:34:55.922','110.172.175.243','okhttp/4.12.0'),
('99f06fb2-6365-4370-84c5-ff9ae32ca462','0b65140a-efe9-49cd-905c-55c21c987781','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$LU0E3jjILzyQbWJk2yAhQe.XdJy5JLogyEpfSl39IQ9z9dg26YKMi',0,3,'CONSUMED','2026-08-20 18:12:56.576','2026-08-20 18:08:56.576','2026-08-20 18:07:56.576','2026-08-20 18:08:27.231','2026-08-20 18:07:56.577','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('9aae3b8f-a8c5-4095-9dab-f129a491752e','2149c152-acb0-4c1d-9013-7cb270216d5b','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$Fdwbv3CX0dMBhpYG2FZdbelBNOTxv8VMEFAaXSSM1XulPk6nsFTvO',0,3,'INVALIDATED','2026-08-02 16:30:01.015','2026-08-02 16:26:01.015','2026-08-02 16:25:01.015',NULL,'2026-08-02 16:25:01.016','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('9f6e8cc7-5e5c-458b-bc1a-769184802677','5f684e3a-4a6c-4e99-b041-d310f530d1d4','1f4eb699-7bd7-4973-a83e-6003c41af65d','LOGIN','$2a$10$y/fmdugyP12kyhwt.pxJ2eStDKFQewErKEM3VzMewDPGq3z..Lrg.',0,3,'INVALIDATED','2026-08-04 09:20:26.418','2026-08-04 09:16:26.418','2026-08-04 09:15:26.418',NULL,'2026-08-04 09:15:26.419','52.23.177.192','PostmanRuntime/7.56.0'),
('9ff18f15-1d01-4cd4-9529-7eba45795ff6','8a827393-ba1a-49ef-bd2a-c2ffe9546302','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$lCCF3HN5mTea5TvEmx.flOt4irP2oqAn6hrpCNDb7/9ncHpWMV2RK',1,3,'INVALIDATED','2026-08-18 14:01:37.756','2026-08-18 13:57:37.756','2026-08-18 13:56:37.756',NULL,'2026-08-18 13:56:37.757','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('a23b59a2-1537-4517-b971-a7acaec96827','f47805aa-6922-41c5-bbd1-ad525f6d7f57','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$wnUdc/PQgQFZmEkkwhMWP.3RY8meOiyJ5HaLhC797CZrFGMgih1dG',0,3,'CONSUMED','2026-08-20 18:19:55.313','2026-08-20 18:15:55.313','2026-08-20 18:14:55.313','2026-08-20 18:15:31.993','2026-08-20 18:14:55.314','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('a6cc3a01-79b6-4ff3-805d-14b2b28b6afd','a1755bfd-c3b2-4898-8e89-1c741befa775','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$0XIDL9Mre4SzQIXkdxkAw.3LC76BrSkC1VOqXdd96cRACbPnubmhG',1,3,'INVALIDATED','2026-08-13 10:41:36.603','2026-08-13 10:37:36.603','2026-08-13 10:36:36.603',NULL,'2026-08-13 10:36:36.604','110.172.175.243','okhttp/4.12.0'),
('a6d55964-b971-4792-bac6-9550aaabc066','d4e508c0-7184-4752-86a7-4582504f677d','deb6ba59-40a2-4388-ac63-b82bb989a21a','LOGIN','$2a$10$5TOq6ydTyXfKp.sg8t9RPuZx4kmSNo.iuvBolJM1EaxLGAmiTDaVW',0,3,'CONSUMED','2026-08-20 09:00:30.649','2026-08-20 08:56:30.649','2026-08-20 08:55:30.649','2026-08-20 08:55:57.758','2026-08-20 08:55:30.650','223.184.189.173','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('a8d9105b-4129-4ee9-9a5e-f8e985c04b77','7994c574-d1e1-4290-9003-2f72b6a6852b','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$ulMKAzo6QPPJv9vSOpirzeaGTYshKDcRAedXorhPOESCAQUAafXqK',0,3,'INVALIDATED','2026-08-02 14:05:08.239','2026-08-02 14:01:08.239','2026-08-02 14:00:08.239',NULL,'2026-08-02 14:00:08.241','122.179.88.203','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('a90aa9e2-2de1-4593-95b7-1f146f5ba9c3','a4eb3d3b-905d-4441-8ab8-777c39b23bf1','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$s4kJqxKI2zZQfJus8pQTlu1MDnN7Lk5JGAmLSpNBMSrPLXxI8y7lG',0,3,'INVALIDATED','2026-08-14 17:51:39.019','2026-08-14 17:47:39.019','2026-08-14 17:46:39.019',NULL,'2026-08-14 17:46:39.020','110.172.175.243','okhttp/4.12.0'),
('a9796636-b57e-4945-8dae-1ea18ad2eaf5','8527ef1e-79f1-4597-9f23-f3cb62df57b9','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$B./ivN7k80sq3I7K9wZz4.U9d7KT22L/63x0YCdNGZJr1N0CVFzia',0,3,'INVALIDATED','2026-08-20 21:08:18.809','2026-08-20 21:04:18.809','2026-08-20 21:03:18.809',NULL,'2026-08-20 21:03:18.810','110.172.175.243','okhttp/4.12.0'),
('ad688bd4-b1a9-464b-bb53-3327941b14f7','62ac2b6c-5795-4fd5-8d35-c33784e4ffdb','deb6ba59-40a2-4388-ac63-b82bb989a21a','LOGIN','$2a$10$TKLhdR/0jAarNwXB4Ddq7uEuN65SWJBHjyeibj1noKfl5LcLxHdEm',0,3,'CONSUMED','2026-08-02 17:52:29.591','2026-08-02 17:48:29.591','2026-08-02 17:47:29.591','2026-08-02 17:48:54.897','2026-08-02 17:47:29.591','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('aea7ce6a-64dc-4beb-8f8f-b82784a4b411','c581ce79-f85d-4f5c-b0e0-a1d46fb22e3a','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$FIqiNYS.ZGxxPDT6mG89U.mtJqxGrrjDlYehUnkDTn4FKDY8EKfpa',0,3,'INVALIDATED','2026-08-15 10:51:02.415','2026-08-15 10:47:02.415','2026-08-15 10:46:02.415',NULL,'2026-08-15 10:46:02.416','110.172.175.243','okhttp/4.12.0'),
('b0d9b6c1-15f3-4fae-8c31-e2fb6a753384','af937e2f-e6b7-4680-a0e0-369163cabe26','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$.CmcDIhBsLZ0L/8B94ia0OJKfIuv5ALPBPsJ19uX8vYWIsDhmZ5Iu',0,3,'CONSUMED','2026-08-12 09:08:39.458','2026-08-12 09:04:39.458','2026-08-12 09:03:39.458','2026-08-12 09:04:42.137','2026-08-12 09:03:39.459','106.219.220.78','PostmanRuntime/7.56.0'),
('b0fa0465-0ae7-4351-b673-3eb0ff3d6696','3cc98c8e-6993-43f6-9a2b-64a4de644844','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$YYW4NMLp/zFR/be.BAYisenfqs8L4.DeG8iOBPbvMgF2Ba7ehYuoO',0,3,'CONSUMED','2026-08-13 17:43:54.572','2026-08-13 17:39:54.572','2026-08-13 17:38:54.572','2026-08-13 17:40:41.516','2026-08-13 17:38:54.572','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('b3e53fdb-5ac2-4000-a354-236e39d2142f','b0bad219-e487-425e-9be2-af5c4d959039','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$/1YzdGXA90Y0TcjZPMlDvuQT.F7lvvyIxg0luUeTMvQltiFnzaj0W',0,3,'CONSUMED','2026-08-18 18:18:54.673','2026-08-18 18:14:54.673','2026-08-18 18:13:54.673','2026-08-18 18:14:34.521','2026-08-18 18:13:54.674','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('b4f458c3-5b3d-4084-b3a9-284042fef062','b62d5054-52e6-4a7a-a398-78008649f852','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$2ZSaBaYCVjXfZnf2exRzwuR5U8BgW2qZYPgEP6MR5NL6onrBP5fly',0,3,'CONSUMED','2026-08-25 12:34:43.204','2026-08-25 12:30:43.204','2026-08-25 12:29:43.204','2026-08-25 12:30:28.302','2026-08-25 12:29:43.205','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('b5dea432-e48f-4492-bbda-94f9b1493a3d','8c4f69f6-041e-4cc6-b472-742902151a1a','1f4eb699-7bd7-4973-a83e-6003c41af65d','LOGIN','$2a$10$jrVfsdNZtVQE9HXeQKLaL..U/TDvle8dS4D3fjkOCLhTgaZUjMtZu',0,3,'INVALIDATED','2026-08-04 10:42:43.578','2026-08-04 10:38:43.578','2026-08-04 10:37:43.578',NULL,'2026-08-04 10:37:43.579','32.197.83.155','PostmanRuntime/7.56.0'),
('b5e9a4f9-00c0-4378-8273-8464bfd31df2','ce48df16-e10f-480f-9f8e-8ccb22403719','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$wSJVpfqyMfnaKzlXBpi/r.KXXPCnni3Cvp84CpKNxTAOWC7l2yCa6',0,3,'CONSUMED','2026-08-04 11:09:23.692','2026-08-04 11:05:23.692','2026-08-04 11:04:23.692','2026-08-04 11:04:39.575','2026-08-04 11:04:23.693','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('b6bee98c-3cdb-4138-a91e-a2c5df35bc3f','35c59b6f-e8cb-4d61-9396-aeee629b314f','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$GRjJuXAJN/LxqVLY7gVtyeaH9u9O6rk/xAsm7D6FVLBe/PiP00LCG',0,3,'INVALIDATED','2026-08-20 12:48:52.302','2026-08-20 12:44:52.302','2026-08-20 12:43:52.302',NULL,'2026-08-20 12:43:52.303','223.184.189.173','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('b781c4f7-3fd5-4d49-98c8-148a3628fe93','fee2d0e7-37ed-47cb-86b5-442e5a5792ae','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$8dkvqKqkNlxTLQPjJcEaT./yEiMIpOZGr/U3ZitE1JayP.bIUItLu',0,3,'INVALIDATED','2026-08-02 16:57:49.287','2026-08-02 16:53:49.287','2026-08-02 16:52:49.287',NULL,'2026-08-02 16:52:49.288','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('b9e6821e-4b8e-4160-9f69-cdedae3a04b8','76f4ff56-ec85-46fe-8797-132d41b2a83b','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$NLPviheXmOXdPEC6XNKhlOVOxGWQD5H518ngUHENQjZ2pYKrfFVm2',0,3,'CONSUMED','2026-08-14 09:10:59.507','2026-08-14 09:06:59.507','2026-08-14 09:05:59.507','2026-08-14 09:07:42.766','2026-08-14 09:05:59.508','223.188.136.65','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('b9ec6067-592b-4734-911a-110e1766fcbc','f543a1ce-f42c-47d2-b01a-3750204a1c93','192a8b18-ec93-45ae-b63d-eb47aad96dd4','LOGIN','$2a$10$F2boi9kOBsW6DiK.OvgOLOsshgK/J2VvXm9BlVw7FdpJ5T/mddRNO',0,3,'CONSUMED','2026-08-18 10:29:22.402','2026-08-18 10:25:22.402','2026-08-18 10:24:22.402','2026-08-18 10:24:45.228','2026-08-18 10:24:22.403','49.43.7.189','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36 Edg/151.0.0.0'),
('ba3d1f2a-7b7f-4e8c-bb07-b2efe2c46156','94ce17dd-0656-4d0d-be65-13c9e7030983','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$56AZfaL3kAO4fDaDKGvlkeRt1QL8uwNns23Kg6rOhSdHC53cVfCAy',0,3,'INVALIDATED','2026-08-13 10:43:20.880','2026-08-13 10:39:20.880','2026-08-13 10:38:20.880',NULL,'2026-08-13 10:38:20.881','110.172.175.243','okhttp/4.12.0'),
('beaca234-e233-4c9f-8668-e456c6b95d5b','82350182-00b5-420f-b636-01c7293297b0','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$yfw.fEVnwJHGXqqPkopj..xxI/1EHBC0tv9v8KeTyc65Fm/WpBirS',0,3,'CONSUMED','2026-08-19 14:02:55.157','2026-08-19 13:58:55.157','2026-08-19 13:57:55.157','2026-08-19 13:58:31.335','2026-08-19 13:57:55.158','223.188.21.249','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('c02bac0d-b727-42fa-97d3-68a831a84ce9','007104be-f2cd-4ce8-a0c1-2aefdc521f8d','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$0yaan4Dym5WpEbPwQG2uXeo0oZn.GEl879YWEH8UQo7VY74ao6lrW',0,3,'INVALIDATED','2026-08-15 12:17:38.138','2026-08-15 12:13:38.138','2026-08-15 12:12:38.138',NULL,'2026-08-15 12:12:38.139','110.172.175.243','okhttp/4.12.0'),
('c09d0df0-befe-403d-bcf2-82175057b361','7bf77b68-0a5a-49f9-84d5-b27e74e4718b','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$SM5w//g/i.naYWjodiXvT.XGa3RzAWUAl0XtgKl3vxmo1AqlFBP6a',0,3,'CONSUMED','2026-08-18 16:49:32.119','2026-08-18 16:45:32.119','2026-08-18 16:44:32.119','2026-08-18 16:46:37.773','2026-08-18 16:44:32.120','110.172.175.243','okhttp/4.12.0'),
('c1ce52e0-ddc0-49d0-b0d6-ad046b9d8f54','ef6f0a3c-8d9d-45f9-85bc-6f1ccd37ddde','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$HO/a4FiqnU5voRV8LeMdgOI1mNE58EmedCvvsmdMCNBs8nAY8./6q',0,3,'INVALIDATED','2026-08-18 14:52:11.322','2026-08-18 14:48:11.322','2026-08-18 14:47:11.322',NULL,'2026-08-18 14:47:11.323','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('c3454701-2737-4357-9f46-6f8a6e2093ba','00c0e9c2-a332-4381-b8dc-4a2879874545','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$qJAiOL5NzpJ62VkF1JXvvOiS8CMVTXL5YXJCOSXJlRsIFUWUtiMUq',0,3,'INVALIDATED','2026-08-04 17:02:34.024','2026-08-04 16:58:34.024','2026-08-04 16:57:34.024',NULL,'2026-08-04 16:57:34.025','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('c3488c28-861c-4097-b143-800931d85bc0','929271a9-6b29-49a3-a800-de21ac5a7043','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$eBfXdunAwT45d9A40D1TcuMr5JJ8Jj4TKkELt/LWaCyrLMvxZJBjm',0,3,'INVALIDATED','2026-08-19 13:12:48.033','2026-08-19 13:08:48.033','2026-08-19 13:07:48.033',NULL,'2026-08-19 13:07:48.034','223.188.21.249','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('d0275ef1-e124-4420-b9ba-e4a1acc862a5','f77e913a-67a7-4e1e-88bc-01aff832501e','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$lrRGoZ9F3BfzNYGsL1xhwe8Duw4dG/wPgijQ9lc6dTGb7/uT0Eah2',0,3,'CONSUMED','2026-08-06 08:51:05.649','2026-08-06 08:47:05.649','2026-08-06 08:46:05.649','2026-08-06 08:46:53.105','2026-08-06 08:46:05.651','110.172.175.243','okhttp/4.12.0'),
('d0a33961-ab6f-4dd4-8d65-f2ac52d1c0c0','5de5f6fd-7fc6-4375-9edf-6e580ee1fe45','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$fMCiFCo0pE5dD2Qbp7XCheqZd6Y1Qx0UHX7ZRvD3H0cTInWpstcEW',0,3,'CONSUMED','2026-08-25 06:41:05.714','2026-08-25 06:37:05.714','2026-08-25 06:36:05.714','2026-08-25 06:37:00.216','2026-08-25 06:36:05.715','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('d23970a2-b214-463b-9ad6-1fbe99397433','3d33a9fc-9c56-4457-aac6-325885a285f7','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$T9gqAiw5RrvWTiXPiK5rHefup5TSaxAJrG7ZCGV8qDzZjaUHdmYz6',0,3,'INVALIDATED','2026-08-18 15:08:05.793','2026-08-18 15:04:05.793','2026-08-18 15:03:05.793',NULL,'2026-08-18 15:03:05.795','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('d342bd05-1c50-494d-adfe-f5bc5c872a97','8807a683-b849-4ec2-b13a-46776716a392','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$wcQbh91ORSbBvGMcl8tgoeqxMOSPxSWlNZwkLRGLHTvrRf4rA3PeK',0,3,'INVALIDATED','2026-08-02 17:14:27.218','2026-08-02 17:10:27.218','2026-08-02 17:09:27.218',NULL,'2026-08-02 17:09:27.219','106.205.171.115','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('d484c490-eb73-43ba-9c18-b42da00795f5','84fd61b4-689a-43cb-92e8-b38ecee91296','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$IKpKsI8xf7yLHHU7pwqR.evHVnrP0wzskzgRpcLfLsnku3BEcYYf2',0,3,'CONSUMED','2026-08-12 08:06:13.424','2026-08-12 08:02:13.424','2026-08-12 08:01:13.424','2026-08-12 08:01:41.008','2026-08-12 08:01:13.425','106.219.220.78','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('d568fa95-1798-4f44-bc43-a99d8f595f8e','73ce9c44-287e-467c-98a7-64d73709b4ed','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$6xWRCn2kG5.J.1un8aW.wud.kNQa.OzhvfhEUoGGQdjCT3Sjz5396',0,3,'INVALIDATED','2026-08-06 08:56:05.751','2026-08-06 08:52:05.751','2026-08-06 08:51:05.751',NULL,'2026-08-06 08:51:05.752','110.172.175.243','okhttp/4.12.0'),
('d6fc89cd-99f2-4b32-b387-65f1448dcb2d','0f207785-aeae-4fde-9b23-e77534c8e838','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$Sqb5lx6CO.O.xzt0VSxBOuG2b6N/3arOkhit7xNp5d35QwF7iU8Tq',0,3,'INVALIDATED','2026-08-15 12:31:06.001','2026-08-15 12:27:06.001','2026-08-15 12:26:06.001',NULL,'2026-08-15 12:26:06.002','110.172.175.243','okhttp/4.12.0'),
('d920d2b5-cc32-40b0-8a63-5ac072cc65e0','70b4aa50-dff8-4c9e-bab6-940c7e70fd3e','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$vi4BBBf/0W1CuwwHim2U1Ot/OKSqOVQg1/RRBX/bFH.s1kBpeVQOq',0,3,'CONSUMED','2026-08-20 09:11:50.899','2026-08-20 09:07:50.899','2026-08-20 09:06:50.899','2026-08-20 09:08:23.993','2026-08-20 09:06:50.900','110.172.175.243','okhttp/4.12.0'),
('db58a8df-8013-48a8-86e2-4496b2cc8df5','682804a6-42fe-4429-8519-624648786dba','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$s32iPF6wGtth8hQlPsOGHOuccuqgjNtliDGhDDGugjlukKTw5OGqy',0,3,'CONSUMED','2026-08-19 13:13:22.462','2026-08-19 13:09:22.462','2026-08-19 13:08:22.462','2026-08-19 13:08:41.415','2026-08-19 13:08:22.463','223.188.21.249','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('dc49ffb1-8464-414f-9254-de52fabd9d64','13b07896-09cb-4802-9c96-80ab577265d5','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$YIGEGF8VSZI6MBnGZ62qpeyQElqgF6LL72KohNKwcj9yAIMRxCnya',0,3,'CONSUMED','2026-08-13 15:00:15.951','2026-08-13 14:56:15.951','2026-08-13 14:55:15.951','2026-08-13 14:55:51.771','2026-08-13 14:55:15.952','110.172.175.243','okhttp/4.12.0'),
('dd8e24e2-c7f3-4b4c-b21d-8aba05541c89','9c3b2831-dd74-4c7b-a4ff-c624c2829f14','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$RK8bXktTa.2WM0UWLmvPFuH9FPBYOuFcTmXH1Y1Zac8ZkJgnxlpp6',0,3,'INVALIDATED','2026-08-07 12:09:05.762','2026-08-07 12:05:05.762','2026-08-07 12:04:05.762',NULL,'2026-08-07 12:04:05.763','110.172.175.243','okhttp/4.12.0'),
('ddb7d7e9-83cd-4d97-961b-5b00e81eaaad','09370260-fb32-458b-8f7d-f1c05d69bbda','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$emyvP3ZWUW/t7Gzcbk/8QelTfeqXK5eb9pDnOSQwjr92hQB28nPFy',0,3,'CONSUMED','2026-08-14 16:37:11.445','2026-08-14 16:33:11.445','2026-08-14 16:32:11.445','2026-08-14 16:32:37.793','2026-08-14 16:32:11.446','110.172.175.243','okhttp/4.12.0'),
('ddf41855-a265-4e86-87aa-704f198a48d9','bcd5048c-2bdd-46f4-9c49-684a26e4504c','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$HuFhuQnajyBJCzAIHTXHLuzyqupzIsScH/LLmEaKeeZI1tozWqXTm',0,3,'CONSUMED','2026-08-18 14:51:31.721','2026-08-18 14:47:31.721','2026-08-18 14:46:31.721','2026-08-18 14:46:56.356','2026-08-18 14:46:31.722','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('de497f58-cf73-439e-9490-d896d46b18ef','dc65964f-eb17-4464-b6e1-c48e10095dfe','192a8b18-ec93-45ae-b63d-eb47aad96dd4','LOGIN','$2a$10$9aiZLc7ncEQ3trw8b3ZUYeHSzKD0Rgt/.sOFOo52hjmfr/J0nHyrm',0,3,'CONSUMED','2026-08-02 17:01:20.845','2026-08-02 16:57:20.845','2026-08-02 16:56:20.845','2026-08-02 16:56:43.207','2026-08-02 16:56:20.846','122.179.88.203','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('decdc4e4-e09d-4c18-9524-d91b842f2e09','84f4abaa-2c97-465c-95fb-114fa15fb897','192a8b18-ec93-45ae-b63d-eb47aad96dd4','LOGIN','$2a$10$B1AmI7XxNgD7tGNS09sPhug919.BJHjY.neuHjrm4wAuBMubd57UO',0,3,'INVALIDATED','2026-08-02 17:05:24.842','2026-08-02 17:01:24.842','2026-08-02 17:00:24.842',NULL,'2026-08-02 17:00:24.843','122.179.88.203','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('e116d4d5-b3e1-400c-b6e7-2006bf8d6e6b','9c4ebe7b-7a44-4809-82c0-801bb6022649','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$2789nfXzGbxlpgvXvIp/K.f3EdIb85vyGKcsrzIp89sbTSwsmE7La',0,3,'CONSUMED','2026-08-04 10:34:03.754','2026-08-04 10:30:03.754','2026-08-04 10:29:03.754','2026-08-04 10:29:45.052','2026-08-04 10:29:03.755','223.188.129.81','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'),
('e27315bd-bb0d-4127-ad87-a95013cae7c4','af210df6-c28b-48de-b9e1-1396e78ce5e3','192a8b18-ec93-45ae-b63d-eb47aad96dd4','LOGIN','$2a$10$Ew/h4asjw4lSEvkjTYOkee99BxRp3hJqYGCdBn3aBfU5fWZcRObnq',0,3,'CONSUMED','2026-08-18 17:32:05.239','2026-08-18 17:28:05.239','2026-08-18 17:27:05.239','2026-08-18 17:27:32.168','2026-08-18 17:27:05.240','203.192.227.83','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('e3275614-87ac-410f-9467-714939526809','014c4d9b-5a80-4615-add8-ba69bbaff54d','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$t5a7jrAgK1yhVlpOLMZZrei6ElNvexo3628b3wxqdHaFm3Yz/sELa',0,3,'CONSUMED','2026-08-24 18:46:10.777','2026-08-24 18:42:10.777','2026-08-24 18:41:10.777','2026-08-24 18:42:08.469','2026-08-24 18:41:10.778','110.172.175.243','okhttp/4.12.0'),
('e34cd36e-3438-42b3-876d-21edbbb23675','194955f2-06ff-416d-a1b3-82c18ce34022','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$neuf0GVdvehy0JtA0bz7pevAmlnxTVns2pERm0DPQ6Yo7T8.OC.Xq',0,3,'EXPIRED','2026-08-06 17:56:03.654','2026-08-06 17:52:03.654','2026-08-06 17:51:03.654',NULL,'2026-08-06 17:51:03.655','223.188.129.81','PostmanRuntime/7.55.1'),
('e3843081-080f-4ba9-a9e9-21111562e118','fd718727-7db0-4934-8518-8ae9d4c79a02','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$lNaZwnCgqEcPaSoJGRifbuRG270TMw3upBGY38OvD9RYDiOZTLCY6',0,3,'INVALIDATED','2026-08-18 15:13:27.305','2026-08-18 15:09:27.305','2026-08-18 15:08:27.305',NULL,'2026-08-18 15:08:27.306','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('e410ba9e-8302-4413-9a19-802330737c2d','421ab8b0-8e80-4404-9c80-907b0b346629','1f4eb699-7bd7-4973-a83e-6003c41af65d','LOGIN','$2a$10$x3yyoOorbNVlRRMqq.iLgua9zZw7AOkor8h3Fzyeo0XvakIeK5AoO',1,3,'CONSUMED','2026-08-20 09:04:40.770','2026-08-20 09:00:40.770','2026-08-20 08:59:40.770','2026-08-20 09:00:13.188','2026-08-20 08:59:40.771','223.184.189.173','okhttp/4.12.0'),
('e701019c-0296-484d-9360-2f8f70f57644','f50e9366-a40d-4e8d-b62d-a7e302196905','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$OAmad6bebMnL86bS5P/GMusM/iTGFtXNpfgSFP7zlb4Q2f/ZnpqhW',0,3,'INVALIDATED','2026-08-12 10:29:54.150','2026-08-12 10:25:54.150','2026-08-12 10:24:54.150',NULL,'2026-08-12 10:24:54.151','106.219.220.78','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('e928ac05-2a01-4daf-8897-b1b465de9ed9','ffeeb03a-7979-42e6-9484-9db64f876c63','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$DjEGDUnICIdBUU2U1QAViOpv4k1lc71q2GxkLvIfzxv3h4.wAmStO',0,3,'INVALIDATED','2026-08-14 17:55:32.325','2026-08-14 17:51:32.325','2026-08-14 17:50:32.325',NULL,'2026-08-14 17:50:32.326','110.172.175.243','okhttp/4.12.0'),
('e966cb3d-d1ab-4e3a-890c-c0cf4d36a59a','876a75a3-4e9b-4946-ae68-9a7bdea3fc4d','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$2lBbjUYQGkCTjHvGFnQHD.VMExVbzKFpUTkTQBI6nJ9oT5aqbgV0m',0,3,'INVALIDATED','2026-08-24 11:14:31.440','2026-08-24 11:10:31.440','2026-08-24 11:09:31.440',NULL,'2026-08-24 11:09:31.441','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('eaafa39a-50be-4c99-b68d-4b5c45e7323c','789f9906-079b-4f0f-adae-a744b12f7e9b','deb6ba59-40a2-4388-ac63-b82bb989a21a','LOGIN','$2a$10$F.UzNfwZDOj5Zhe2hHu69e2/XL0YFF8pMZ9DFZAGGzbCnIoaoQI9W',0,3,'CONSUMED','2026-08-20 19:23:35.012','2026-08-20 19:19:35.012','2026-08-20 19:18:35.012','2026-08-20 19:19:04.700','2026-08-20 19:18:35.013','223.184.189.173','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('ec96503d-f64f-436c-90fd-40e48049edbc','31876f67-f009-469a-862f-a03511483618','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$sWKASbE6ujjDjfJmBStCAen.Vlo.PafWV6/bsCLswDjANHdGq7/ye',0,3,'INVALIDATED','2026-08-14 18:00:46.596','2026-08-14 17:56:46.596','2026-08-14 17:55:46.596',NULL,'2026-08-14 17:55:46.596','110.172.175.243','okhttp/4.12.0'),
('ef47dd27-4b9d-4e21-89c8-9b7a310d2082','c2960692-7d1a-44f1-ac79-1be113eae8dd','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$o5MJGoJ2IeZbcxDz364M5eAFYUScCZUCJMIXMxfy0/tcJ7jfhNDSW',0,3,'CONSUMED','2026-08-13 10:37:18.280','2026-08-13 10:33:18.280','2026-08-13 10:32:18.280','2026-08-13 10:32:42.010','2026-08-13 10:32:18.281','110.172.175.243','okhttp/4.12.0'),
('f030e89a-c033-4461-9afb-f8d8f69540d0','8f1d409e-9a73-42a2-b33e-c1139a0403e2','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$aVwMSG1ZkX5DEfag9z63p.34YJmt.Efn1yNEzyhqO4JckNzYAXxZe',0,3,'CONSUMED','2026-08-20 18:29:39.655','2026-08-20 18:25:39.655','2026-08-20 18:24:39.655','2026-08-20 18:25:23.637','2026-08-20 18:24:39.656','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('f06b4cf3-b3cc-48a6-879a-4bb9bf2409a1','7d0c79da-d526-4a57-9131-faf27304bf60','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$UIDFwNWp.YXYiftKJXYEFuPNhe2ZZoZBDN4tKeeURPTg9yG4yniUm',0,3,'CONSUMED','2026-08-24 19:51:44.512','2026-08-24 19:47:44.512','2026-08-24 19:46:44.512','2026-08-24 19:47:35.136','2026-08-24 19:46:44.513','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('f26d3aa2-0bd5-4560-84de-94861895b9dd','b21a8569-a029-4144-8233-bc6c2f339626','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$W6x2vXP2fKqhBboYT883Oegv0xTtPVBscbUpZ9.Pimjgr9IqYeZXK',0,3,'CONSUMED','2026-08-13 10:20:12.483','2026-08-13 10:16:12.483','2026-08-13 10:15:12.483','2026-08-13 10:15:37.195','2026-08-13 10:15:12.484','110.172.175.243','okhttp/4.12.0'),
('f6e30f22-9aec-47c7-a06e-ce3c009b0419','141582c5-2f02-4c6e-b4db-348722d48d45','0178a3b1-2953-4fef-8bb6-dec646f5997f','LOGIN','$2a$10$2vCmk4HhbdawFglJ5F5vyO2AsDK9VzAS7OZFp8VKgC1GJu3o4sJP.',0,3,'INVALIDATED','2026-08-18 13:40:36.159','2026-08-18 13:36:36.159','2026-08-18 13:35:36.159',NULL,'2026-08-18 13:35:36.160','223.184.191.234','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'),
('f77f3ae8-200f-49ad-9743-6df48fec54d1','083eb6a2-953e-4206-a93a-75bb1597fd54','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$H2bb6W7/agLqit955YcZIeE83WruCuCeseen.hJg/AjwZbl0TYXOC',0,3,'CONSUMED','2026-08-20 18:37:50.231','2026-08-20 18:33:50.231','2026-08-20 18:32:50.231','2026-08-20 18:33:40.294','2026-08-20 18:32:50.232','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('f793633f-b09c-4ce9-8b92-3fb373963877','821b3958-4a21-4a48-9f55-525eb643519d','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$eEZTJvtXmq2HRAgHlN.nguGJN0VWdHCVKARJMoL67P4w6URpVUNJu',0,3,'INVALIDATED','2026-08-15 12:27:31.560','2026-08-15 12:23:31.560','2026-08-15 12:22:31.560',NULL,'2026-08-15 12:22:31.561','110.172.175.243','okhttp/4.12.0'),
('f80909d0-f96c-4425-ad93-1dfdd992d482','84217035-98de-47c7-be59-270a29924f51','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$.h6relapFhGAFTduy3kXzeDFxZF4rdBsUGkamP7TurkUJiod5DHe6',0,3,'CONSUMED','2026-08-12 10:16:07.853','2026-08-12 10:12:07.853','2026-08-12 10:11:07.853','2026-08-12 10:11:32.360','2026-08-12 10:11:07.853','106.219.220.78','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('f8abfdd7-90a3-465e-8522-3d94837ee1ff','7611c9c2-2c17-4d59-8c08-fa0eb6844ee8','7dda3d4e-f13c-48d1-83db-c8d93206e3ac','LOGIN','$2a$10$PmwQyZlD5b2ynNsM/5rqqOTgCiUEedsXnDFJ99SRERGnXRmMf6dvK',0,3,'CONSUMED','2026-08-04 17:08:54.243','2026-08-04 17:04:54.243','2026-08-04 17:03:54.243','2026-08-04 17:04:23.091','2026-08-04 17:03:54.244','223.185.38.238','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36 Edg/150.0.0.0'),
('f92bb08d-0ee1-4109-9d50-ef615ea022b8','4ec35809-d20a-42c2-99d3-1b9fe15957c6','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$ouG4LD70vQJFGhV/n7g2nuknGyQDB69Gleg.RtWzJOLRg8GBB.Aw2',1,3,'CONSUMED','2026-08-06 10:33:02.792','2026-08-06 10:29:02.792','2026-08-06 10:28:02.792','2026-08-06 10:28:45.740','2026-08-06 10:28:02.793','110.172.175.243','okhttp/4.12.0'),
('fc5bd325-8411-4a02-9de7-aa98ce8e8c19','dd9fcefc-17d9-4fc2-9a2c-95fdd4157496','20728ed1-23a9-4692-9851-3660264ffd41','LOGIN','$2a$10$V2BCbKEdNPvZDDO9lFQds.UQLg0GGsNcYS.5qhC9zvd6tABVPG2Iu',0,3,'CONSUMED','2026-08-21 07:20:50.589','2026-08-21 07:16:50.589','2026-08-21 07:15:50.589','2026-08-21 07:16:14.694','2026-08-21 07:15:50.590','110.172.175.243','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'),
('fe8fab11-7dca-421e-88ad-58e9361a8c14','e821b606-96a3-4e0b-86bb-07a97b0671c9','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$Kn2zQ2QCu7VyqlN.Xfpsju87UkZSWF9YbPuMifZ6Jy4NWQqZ.hxHC',0,3,'CONSUMED','2026-08-06 18:05:19.129','2026-08-06 18:01:19.129','2026-08-06 18:00:19.129','2026-08-06 18:01:01.443','2026-08-06 18:00:19.130','223.188.129.81','PostmanRuntime/7.55.1'),
('feb00707-a4cf-49ed-a73f-e8b9a93013e4','8f630494-f0f7-4d9c-ab60-7bf307bf3e0a','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','LOGIN','$2a$10$2TNOvrqDYTSeSh4LOVlm2ecrn0BKhO6/AjuS.RHhGGWyKzeO6GnyG',0,3,'INVALIDATED','2026-08-15 12:19:05.690','2026-08-15 12:15:05.690','2026-08-15 12:14:05.690',NULL,'2026-08-15 12:14:05.691','110.172.175.243','okhttp/4.12.0');
/*!40000 ALTER TABLE `email_otps` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventory`
--

DROP TABLE IF EXISTS `inventory`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory` (
  `id` varchar(191) NOT NULL,
  `business_id` varchar(191) DEFAULT NULL,
  `warehouse_id` varchar(191) NOT NULL,
  `customer_id` varchar(191) DEFAULT NULL,
  `product_name` varchar(191) NOT NULL,
  `company_name` varchar(191) NOT NULL,
  `batch_number` varchar(191) NOT NULL,
  `carton_quantity` int(11) NOT NULL,
  `available_quantity` int(11) NOT NULL,
  `in_date` datetime(3) NOT NULL,
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0,
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_by` varchar(191) DEFAULT NULL,
  `updated_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `inventory_business_id_key` (`business_id`),
  KEY `inventory_warehouse_id_idx` (`warehouse_id`),
  KEY `inventory_customer_id_idx` (`customer_id`),
  KEY `inventory_batch_number_idx` (`batch_number`),
  CONSTRAINT `inventory_warehouse_id_fkey` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventory`
--

LOCK TABLES `inventory` WRITE;
/*!40000 ALTER TABLE `inventory` DISABLE KEYS */;
INSERT INTO `inventory` VALUES
('1df16339-cb82-441e-859c-4a05e6e1a951','STK-000002','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','ABC','BCD','BTC-28900',300,210,'2026-08-04 00:00:00.000',1,'2026-08-20 08:58:04.810','deb6ba59-40a2-4388-ac63-b82bb989a21a','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-19 13:20:50.297','2026-08-20 08:58:04.811'),
('256474f9-bf88-4236-8cc9-93d75ae6bb42','STK-000005','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','ABC','BCD','sdsdsd',300,90,'2026-08-19 00:00:00.000',1,'2026-08-19 15:38:22.948','20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:33:33.922','2026-08-19 15:38:22.949'),
('6468b1f2-3492-4cfe-aa4d-7952abc02132','STK-000003','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','ABC','BCD','BTC082026',400,300,'2026-08-19 00:00:00.000',1,'2026-08-19 15:22:05.733','20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 14:37:26.434','2026-08-19 15:22:05.734'),
('7963893c-3612-436d-ac05-814c83254d77',NULL,'e8dd76ad-1f5b-4a06-82cb-e7f5b93923b9','01103662-9c97-41d7-8b33-1abd726cbfaf','Saridon','Reddy','1234',5,5,'2026-08-04 00:00:00.000',0,NULL,'7dda3d4e-f13c-48d1-83db-c8d93206e3ac','7dda3d4e-f13c-48d1-83db-c8d93206e3ac','2026-08-04 17:09:00.197','2026-08-04 17:09:00.197'),
('95a573c1-98d3-45e6-a4b0-1c322fa0ac9d',NULL,'2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','Cough Syrup','Mankind','BTC-2020',50,50,'2026-07-27 00:00:00.000',0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-04 10:59:58.497','2026-08-19 11:47:36.985'),
('9831eea6-a74e-4dba-a5a6-75efd05abbf8','STK-000006','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','ABC','BCD','asdsdf',100,90,'2026-08-19 00:00:00.000',1,'2026-08-19 15:44:39.476','20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:38:35.209','2026-08-19 15:44:39.477'),
('9bf4a2de-31d9-40c8-a099-1bd5a9c2445e','STK-000004','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','ABC','BCD','dada',300,10,'2026-08-20 00:00:00.000',1,'2026-08-19 15:38:19.822','20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:22:20.375','2026-08-19 15:38:19.823'),
('9cefcddc-50b7-4c3d-96bb-71a2920b316a','STK-000009','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','ABC','BCD','csdfsf',210,206,'2026-08-21 00:00:00.000',0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-21 07:17:43.376','2026-08-24 18:59:53.998'),
('d5837f3a-5441-4a2c-956d-5f5794ad8a36','STK-000008','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','ABC','BCD','BTGC-100',100,10,'2026-08-12 00:00:00.000',0,NULL,'deb6ba59-40a2-4388-ac63-b82bb989a21a','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 08:58:27.133','2026-08-20 09:22:34.956'),
('df561a91-fef8-4bce-bc5c-19d1111c3043','STK-000007','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','ABC','BCD','asdasdsad',210,92,'2026-08-19 00:00:00.000',0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:45:10.247','2026-08-24 19:44:57.445'),
('f213a8bf-4e27-497b-b043-7b966231c74d','STK-000001','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','ABC','BCD','dasdada',70,60,'2026-08-19 00:00:00.000',1,'2026-08-19 11:43:20.001','20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 11:42:42.112','2026-08-19 11:43:20.002'),
('f3c5f333-3f3f-4fbb-a7b1-9953949edcc4',NULL,'2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','Cough Syrup','Mankind','BTC-2589',110,87,'2026-07-24 00:00:00.000',0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-04 10:59:03.805','2026-08-19 11:02:34.290');
/*!40000 ALTER TABLE `inventory` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventory_transactions`
--

DROP TABLE IF EXISTS `inventory_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory_transactions` (
  `id` varchar(191) NOT NULL,
  `inventory_id` varchar(191) NOT NULL,
  `type` enum('INCREASE','DECREASE','DISPATCH','INITIAL') NOT NULL,
  `quantity` int(11) NOT NULL,
  `reason` varchar(191) DEFAULT NULL,
  `reference_id` varchar(191) DEFAULT NULL,
  `performed_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `inventory_transactions_inventory_id_idx` (`inventory_id`),
  CONSTRAINT `inventory_transactions_inventory_id_fkey` FOREIGN KEY (`inventory_id`) REFERENCES `inventory` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventory_transactions`
--

LOCK TABLES `inventory_transactions` WRITE;
/*!40000 ALTER TABLE `inventory_transactions` DISABLE KEYS */;
INSERT INTO `inventory_transactions` VALUES
('05a0a7d4-dd09-4c34-ad55-5bc7b3ad62e3','256474f9-bf88-4236-8cc9-93d75ae6bb42','DECREASE',200,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:38:00.624'),
('098e853d-dbf1-456b-baaa-5c0a790ca4e2','f213a8bf-4e27-497b-b043-7b966231c74d','DECREASE',10,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 11:43:07.463'),
('13f922e2-0fa7-4534-85b2-49c3ad5d0d67','9bf4a2de-31d9-40c8-a099-1bd5a9c2445e','DECREASE',200,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:32:08.573'),
('1c4d0191-2b2d-460b-b121-77881272ac1c','9cefcddc-50b7-4c3d-96bb-71a2920b316a','INITIAL',100,'Initial stock',NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-21 07:17:43.378'),
('1cd16a06-8e2e-49d7-9a14-030a2009597d','9831eea6-a74e-4dba-a5a6-75efd05abbf8','DECREASE',10,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:38:43.324'),
('22168ea8-8a5f-4e82-b1f8-55da802e6c36','9bf4a2de-31d9-40c8-a099-1bd5a9c2445e','INITIAL',100,'Initial stock',NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:22:20.377'),
('29148a2d-1eb1-461c-9206-035b3c22bb17','256474f9-bf88-4236-8cc9-93d75ae6bb42','DECREASE',10,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:33:47.569'),
('341d210f-21f1-43f2-83ad-102bfd7b3c28','9cefcddc-50b7-4c3d-96bb-71a2920b316a','INCREASE',10,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-21 07:18:15.190'),
('379cc6e9-f415-4e8d-8018-8e37e7349f64','6468b1f2-3492-4cfe-aa4d-7952abc02132','INCREASE',200,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 14:38:05.012'),
('43f0c33b-02b5-4b17-8c70-7e8f6a4e8032','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','INITIAL',100,'Initial stock',NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-04 10:59:03.808'),
('47dcb97d-e03a-47a6-9c36-f4b04c98971c','1df16339-cb82-441e-859c-4a05e6e1a951','INCREASE',200,NULL,NULL,'deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-19 13:27:38.450'),
('4af22b14-19ae-45ad-86ad-b08d391d48cc','256474f9-bf88-4236-8cc9-93d75ae6bb42','INITIAL',100,'Initial stock',NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:33:33.924'),
('4d9baa28-6d57-49f7-82aa-07d6a9bf13c3','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','INCREASE',10,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-04 17:24:12.678'),
('5128b0d9-5110-4a2c-9a12-0f695440dc85','256474f9-bf88-4236-8cc9-93d75ae6bb42','INCREASE',200,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:34:03.574'),
('527299fe-ec89-4a89-831a-f707ba352559','7963893c-3612-436d-ac05-814c83254d77','INITIAL',5,'Initial stock',NULL,'7dda3d4e-f13c-48d1-83db-c8d93206e3ac','2026-08-04 17:09:00.199'),
('68822d5a-7d39-4d74-ae2d-cc2914910357','d5837f3a-5441-4a2c-956d-5f5794ad8a36','DISPATCH',5,'Dispatch approved (01d4ce2c-37f7-4a66-ba38-fe7449d7b050)','01d4ce2c-37f7-4a66-ba38-fe7449d7b050','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:14:38.977'),
('6b56c29b-c170-484a-8e29-577a5d1a4dee','df561a91-fef8-4bce-bc5c-19d1111c3043','DISPATCH',5,'Dispatch approved (d4835b6e-c1cf-46bc-83ea-4c2639e973f7)','d4835b6e-c1cf-46bc-83ea-4c2639e973f7','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-20 16:58:30.797'),
('6cc143df-0ebe-4481-b6be-ba7311a645f9','df561a91-fef8-4bce-bc5c-19d1111c3043','DISPATCH',3,'Dispatch approved (ef9ebfd3-8726-4140-9ad4-442598b497a7)','ef9ebfd3-8726-4140-9ad4-442598b497a7','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-24 19:44:57.446'),
('6cc4c970-ead8-470b-a0de-23772844bb9f','6468b1f2-3492-4cfe-aa4d-7952abc02132','DECREASE',10,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 14:57:11.091'),
('6f79da96-da3a-4303-83a0-d95e6b0778f9','df561a91-fef8-4bce-bc5c-19d1111c3043','INITIAL',100,'Initial stock',NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:45:10.249'),
('7110882e-346f-4d64-9413-30218c4ea351','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','DISPATCH',4,'Dispatch approved (7d9cfa01-0340-4fb7-a00b-491dd41422df)','7d9cfa01-0340-4fb7-a00b-491dd41422df','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 11:02:34.291'),
('726ac07e-806a-4783-8410-368e6cdc3aaf','d5837f3a-5441-4a2c-956d-5f5794ad8a36','DISPATCH',50,'Dispatch approved (a1f99a69-c36d-4c44-9b9d-918b37396c5d)','a1f99a69-c36d-4c44-9b9d-918b37396c5d','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:07:39.693'),
('7921eb1b-35f3-476d-b529-dee25a6e7340','d5837f3a-5441-4a2c-956d-5f5794ad8a36','DISPATCH',2,'Dispatch approved (8ccd89dc-aeef-4dc3-b1d5-32420976724e)','8ccd89dc-aeef-4dc3-b1d5-32420976724e','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:13:07.938'),
('7995f29d-b062-4798-b8b2-3a89925bd1e7','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','DISPATCH',10,'Dispatch approved (request 139cc037-afb5-448f-a787-59e374b654e4)','139cc037-afb5-448f-a787-59e374b654e4','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-07 15:59:03.873'),
('86d4206b-d2cd-45b3-b29b-ada92a129bf4','9cefcddc-50b7-4c3d-96bb-71a2920b316a','INCREASE',200,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-21 07:18:01.779'),
('87394b8d-4673-4304-bacd-5635a118a9f6','d5837f3a-5441-4a2c-956d-5f5794ad8a36','INITIAL',200,'Initial stock',NULL,'deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 08:58:27.135'),
('898ef4c3-ed66-4602-8a65-a504808de598','9cefcddc-50b7-4c3d-96bb-71a2920b316a','DECREASE',90,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-21 07:18:20.600'),
('8aaa2b45-4291-402a-ad3d-0fb701306d3f','df561a91-fef8-4bce-bc5c-19d1111c3043','DISPATCH',90,'Dispatch approved (3cd81175-228f-4f88-85a3-c440f3001ae3)','3cd81175-228f-4f88-85a3-c440f3001ae3','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:47:33.788'),
('8b285aa2-6c1e-4d8b-96d4-25839decf5f4','6468b1f2-3492-4cfe-aa4d-7952abc02132','INITIAL',100,'Initial stock',NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 14:37:26.437'),
('912cdda9-d7ee-415f-956b-903e8c0e25bb','6468b1f2-3492-4cfe-aa4d-7952abc02132','INCREASE',100,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 14:56:31.725'),
('91f56222-04cb-4a4b-b4dc-b8ddc1a9ea18','df561a91-fef8-4bce-bc5c-19d1111c3043','DECREASE',10,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:45:18.864'),
('968a1b41-c326-45ae-9d53-7b15bffd3c95','d5837f3a-5441-4a2c-956d-5f5794ad8a36','DECREASE',100,NULL,NULL,'deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 08:58:42.196'),
('9c1f2879-af60-4fe5-800e-684daef6cad6','9cefcddc-50b7-4c3d-96bb-71a2920b316a','DECREASE',10,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-21 07:17:53.123'),
('9c28e351-ed97-44e3-b12f-22846d669b98','9cefcddc-50b7-4c3d-96bb-71a2920b316a','DECREASE',200,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-21 07:18:09.813'),
('a50013b5-44e6-4a60-98b3-cf8d039d2903','9cefcddc-50b7-4c3d-96bb-71a2920b316a','DISPATCH',4,'Dispatch approved (8872fb06-8fcb-4aad-9187-d1413621a303)','8872fb06-8fcb-4aad-9187-d1413621a303','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-24 18:59:53.999'),
('a9386edd-8862-4b87-8297-bcf32ec44062','df561a91-fef8-4bce-bc5c-19d1111c3043','DISPATCH',20,'Dispatch approved (703c8c83-d222-4d99-b54e-bca42a0e9378)','703c8c83-d222-4d99-b54e-bca42a0e9378','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-20 16:55:15.731'),
('ab45a255-e09b-4e7a-8eb8-74ee950ff039','d5837f3a-5441-4a2c-956d-5f5794ad8a36','DISPATCH',17,'Dispatch approved (b5a103e3-b1bc-4bc3-a10b-96b50df05826)','b5a103e3-b1bc-4bc3-a10b-96b50df05826','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:08:21.416'),
('b053df84-1692-4812-81f0-dafaa9bde1f3','df561a91-fef8-4bce-bc5c-19d1111c3043','DECREASE',80,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:46:20.742'),
('b2ec7373-2bfe-42f7-aba2-cec31866c8f1','95a573c1-98d3-45e6-a4b0-1c322fa0ac9d','INITIAL',50,'Initial stock',NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-04 10:59:58.499'),
('b3dee7c7-8123-40ff-b2cb-502c7d8aa83f','6468b1f2-3492-4cfe-aa4d-7952abc02132','DECREASE',90,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 14:37:42.929'),
('bc96409d-e09c-412a-b419-57912af63755','f213a8bf-4e27-497b-b043-7b966231c74d','INITIAL',40,'Initial stock',NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 11:42:42.114'),
('bd8f5d51-ff67-4a27-a4d2-3a3f830cf7ec','1df16339-cb82-441e-859c-4a05e6e1a951','DECREASE',90,'Wrong Quantity added',NULL,'deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-19 13:26:54.307'),
('bfd918ec-cc1a-4cde-b23a-c05372bfec8b','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','DISPATCH',4,'Dispatch approved (request 40d5539e-baf5-4e7c-8c3f-d0eca636b26b)','40d5539e-baf5-4e7c-8c3f-d0eca636b26b','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-07 15:46:44.056'),
('c69f35bd-a4f5-4f4e-9a8a-de63ade4f519','1df16339-cb82-441e-859c-4a05e6e1a951','INITIAL',100,'Initial stock',NULL,'deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-19 13:20:50.299'),
('cd4f5695-7f2e-411e-9f0f-bb03fb0a05ba','9bf4a2de-31d9-40c8-a099-1bd5a9c2445e','INCREASE',200,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:22:45.177'),
('cfd5e8e2-1201-49ea-af2f-7c21a87149ba','9831eea6-a74e-4dba-a5a6-75efd05abbf8','INITIAL',100,'Initial stock',NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:38:35.211'),
('d8c7b87e-5b56-48f0-b316-2f5054183570','9cefcddc-50b7-4c3d-96bb-71a2920b316a','INCREASE',200,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-21 07:18:25.554'),
('decfc3e5-02e3-4c5a-b01e-388124fdf306','9bf4a2de-31d9-40c8-a099-1bd5a9c2445e','DECREASE',90,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:22:29.638'),
('e4a50d2f-2a12-4a28-a163-cda4abb640da','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','DISPATCH',3,'Dispatch approved (request 47892e42-6a16-481a-b723-0318321a1e55)','47892e42-6a16-481a-b723-0318321a1e55','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-12 08:19:12.886'),
('e71cdaf8-9c49-4deb-b69f-ccf244d63da4','f3c5f333-3f3f-4fbb-a7b1-9953949edcc4','DISPATCH',2,'Dispatch approved (6b96ce5c-1b49-49e4-a2d2-2dc2f1494431)','6b96ce5c-1b49-49e4-a2d2-2dc2f1494431','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-18 16:34:32.887'),
('e8feed02-874e-4f27-b498-2794af82be9d','d5837f3a-5441-4a2c-956d-5f5794ad8a36','DISPATCH',1,'Dispatch approved (8ce6d38c-247f-4217-8702-f4b6f03f315d)','8ce6d38c-247f-4217-8702-f4b6f03f315d','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:22:34.958'),
('ec487dd3-b90b-4725-8d16-e88142166c93','f213a8bf-4e27-497b-b043-7b966231c74d','INCREASE',30,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 11:42:57.752'),
('ecf81970-15e3-445f-93d4-ed098d104223','d5837f3a-5441-4a2c-956d-5f5794ad8a36','DISPATCH',15,'Dispatch approved (cae6be50-ce48-4c05-9ed4-2933eb0d6da5)','cae6be50-ce48-4c05-9ed4-2933eb0d6da5','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:08:08.335'),
('f24d8d46-a03d-47ef-8a10-ab9de70722b0','df561a91-fef8-4bce-bc5c-19d1111c3043','INCREASE',200,NULL,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:46:32.565');
/*!40000 ALTER TABLE `inventory_transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoice_additional_charges`
--

DROP TABLE IF EXISTS `invoice_additional_charges`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoice_additional_charges` (
  `id` varchar(191) NOT NULL,
  `invoice_id` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `invoice_additional_charges_invoice_id_idx` (`invoice_id`),
  CONSTRAINT `invoice_additional_charges_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoice_additional_charges`
--

LOCK TABLES `invoice_additional_charges` WRITE;
/*!40000 ALTER TABLE `invoice_additional_charges` DISABLE KEYS */;
INSERT INTO `invoice_additional_charges` VALUES
('08e3a10d-dbb2-444d-9774-87a748b63c0f','236feb97-d3e2-4432-8e52-2e0c4405844e','Roof',100.05,'2026-08-19 12:56:20.255'),
('a2ea5cda-cfca-4644-8ee6-b1ebcba7df67','236feb97-d3e2-4432-8e52-2e0c4405844e','Ice cream',100.00,'2026-08-19 12:56:20.254'),
('ee6c6a53-5536-493b-b8a4-935132bcb962','184ff63d-63e8-47f5-9928-fdfbd01a1415','Freight charges',200.00,'2026-08-12 08:04:31.471');
/*!40000 ALTER TABLE `invoice_additional_charges` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoice_items`
--

DROP TABLE IF EXISTS `invoice_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoice_items` (
  `id` varchar(191) NOT NULL,
  `invoice_id` varchar(191) NOT NULL,
  `product_name` varchar(191) NOT NULL,
  `batch_number` varchar(191) NOT NULL,
  `quantity` int(11) NOT NULL,
  `in_date` datetime(3) NOT NULL,
  `dispatch_date` datetime(3) NOT NULL,
  `storage_days` int(11) NOT NULL,
  `billable_days` int(11) NOT NULL DEFAULT 7,
  `billable_weeks` int(11) NOT NULL DEFAULT 1,
  `rate` decimal(12,4) NOT NULL,
  `subtotal` decimal(14,2) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `invoice_items_invoice_id_idx` (`invoice_id`),
  CONSTRAINT `invoice_items_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoice_items`
--

LOCK TABLES `invoice_items` WRITE;
/*!40000 ALTER TABLE `invoice_items` DISABLE KEYS */;
INSERT INTO `invoice_items` VALUES
('0fc7fe59-9015-4fbd-9d6f-032865288cde','236feb97-d3e2-4432-8e52-2e0c4405844e','Cough Syrup','BTC-2589',3,'2026-07-24 00:00:00.000','2026-08-12 00:00:00.000',19,1,1,10.0000,570.00,'2026-08-12 08:32:34.295'),
('331e66ea-aed1-410e-ad1c-7550e75f42d6','754ee19e-3378-4a89-9f84-9a94f21f15d7','ABC','asdasdsad',90,'2026-08-19 00:00:00.000','2026-08-19 00:00:00.000',1,7,1,10.0000,6300.00,'2026-08-19 15:47:59.994'),
('3bd82aa7-f036-468f-85ae-a9b4f33e26d7','e24540b5-449a-4526-a146-36c0aea34147','ABC','csdfsf',4,'2026-08-21 00:00:00.000','2026-08-24 00:00:00.000',3,7,1,10.0000,280.00,'2026-08-24 19:00:07.542'),
('3d49c5b1-d672-4fb3-be87-cb038af9e594','8c498e84-b5a9-4b8c-b816-5564813d917f','Cough Syrup','BTC-2589',4,'2026-07-24 00:00:00.000','2026-08-19 00:00:00.000',26,28,4,10.0000,1120.00,'2026-08-19 11:02:48.478'),
('455be6ad-aeab-4a27-b2a2-e96b8c223c0a','c90fa9de-a4ec-415b-828f-a38586bb5898','Cough Syrup','BTC-2589',10,'2026-07-24 00:00:00.000','2026-08-19 00:00:00.000',26,28,4,10.0000,2800.00,'2026-08-19 11:13:44.481'),
('470d9185-f17a-48ad-a7f7-84af91e72cb1','e24540b5-449a-4526-a146-36c0aea34147','ABC','asdasdsad',3,'2026-08-19 00:00:00.000','2026-08-24 00:00:00.000',5,7,1,10.0000,210.00,'2026-08-24 19:44:57.457'),
('494e1723-f6f3-4353-b3ef-fa5c15af5144','184ff63d-63e8-47f5-9928-fdfbd01a1415','Cough Syrup','BTC-2589',4,'2026-07-24 00:00:00.000','2026-08-07 00:00:00.000',14,1,1,10.0000,560.00,'2026-08-07 15:47:31.905'),
('8cbc0e14-0aeb-4761-bde1-bd2f8ea1251b','1d79fdfc-b436-4e00-8e1d-556ee2ab1e46','ABC','BTGC-100',50,'2026-08-12 00:00:00.000','2026-08-20 00:00:00.000',8,14,2,5.0000,3500.00,'2026-08-20 09:07:39.709'),
('8d8d8bd6-1a5e-47db-911e-9afe63fa83cb','1d79fdfc-b436-4e00-8e1d-556ee2ab1e46','ABC','BTGC-100',2,'2026-08-12 00:00:00.000','2026-08-20 00:00:00.000',8,14,2,5.0000,140.00,'2026-08-20 09:13:16.968'),
('b113b11a-d199-4dfe-a67c-3312f14bce0f','139d12aa-e18d-43c4-bd18-0fa2d9350980','ABC','asdasdsad',5,'2026-08-19 00:00:00.000','2026-08-20 00:00:00.000',1,7,1,10.0000,350.00,'2026-08-20 18:33:52.351'),
('da8f3f56-11de-4dcd-8c82-30b243ddd3a0','8c498e84-b5a9-4b8c-b816-5564813d917f','Cough Syrup','BTC-2589',2,'2026-07-24 00:00:00.000','2026-08-19 00:00:00.000',26,28,4,10.0000,560.00,'2026-08-19 10:33:48.603'),
('ef4c94c7-d274-4bbf-a4d7-0f493644ea9d','1d79fdfc-b436-4e00-8e1d-556ee2ab1e46','ABC','BTGC-100',17,'2026-08-12 00:00:00.000','2026-08-20 00:00:00.000',8,14,2,5.0000,1190.00,'2026-08-20 09:08:21.427'),
('f54a14eb-42df-44fd-9ad6-8e03a79ecea9','139d12aa-e18d-43c4-bd18-0fa2d9350980','ABC','asdasdsad',20,'2026-08-19 00:00:00.000','2026-08-20 00:00:00.000',1,7,1,10.0000,1400.00,'2026-08-20 16:55:24.201'),
('f8acd462-720d-4cd1-bf06-d762d70039e1','1d79fdfc-b436-4e00-8e1d-556ee2ab1e46','ABC','BTGC-100',5,'2026-08-12 00:00:00.000','2026-08-20 00:00:00.000',8,14,2,5.0000,350.00,'2026-08-20 09:15:04.029'),
('f90da12f-35a3-46d7-b024-0da22d580f81','1d79fdfc-b436-4e00-8e1d-556ee2ab1e46','ABC','BTGC-100',15,'2026-08-12 00:00:00.000','2026-08-20 00:00:00.000',8,14,2,5.0000,1050.00,'2026-08-20 09:08:08.344');
/*!40000 ALTER TABLE `invoice_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoices`
--

DROP TABLE IF EXISTS `invoices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoices` (
  `id` varchar(191) NOT NULL,
  `invoice_number` varchar(191) NOT NULL,
  `warehouse_id` varchar(191) NOT NULL,
  `customer_id` varchar(191) NOT NULL,
  `dispatch_request_id` varchar(191) DEFAULT NULL,
  `issue_date` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `due_date` datetime(3) DEFAULT NULL,
  `subtotal` decimal(14,2) NOT NULL,
  `gst_percent` decimal(5,2) NOT NULL,
  `gst_amount` decimal(14,2) NOT NULL,
  `additional_charges_total` decimal(14,2) NOT NULL DEFAULT 0.00,
  `grand_total` decimal(14,2) NOT NULL,
  `status` enum('UNPAID','PAID','CANCELLED') NOT NULL DEFAULT 'UNPAID',
  `paid_at` datetime(3) DEFAULT NULL,
  `payment_reference` varchar(191) DEFAULT NULL,
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0,
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_by` varchar(191) DEFAULT NULL,
  `updated_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  `actual_dispatch_date` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `invoices_invoice_number_key` (`invoice_number`),
  UNIQUE KEY `invoices_dispatch_request_id_key` (`dispatch_request_id`),
  KEY `invoices_warehouse_id_idx` (`warehouse_id`),
  KEY `invoices_customer_id_idx` (`customer_id`),
  KEY `invoices_status_idx` (`status`),
  CONSTRAINT `invoices_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `invoices_dispatch_request_id_fkey` FOREIGN KEY (`dispatch_request_id`) REFERENCES `dispatch_requests` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `invoices_warehouse_id_fkey` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoices`
--

LOCK TABLES `invoices` WRITE;
/*!40000 ALTER TABLE `invoices` DISABLE KEYS */;
INSERT INTO `invoices` VALUES
('139d12aa-e18d-43c4-bd18-0fa2d9350980','INV-2026-000005','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','703c8c83-d222-4d99-b54e-bca42a0e9378','2026-08-20 16:55:24.199',NULL,1750.00,18.00,315.00,0.00,2065.00,'PAID','2026-08-20 18:34:06.217',NULL,0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-20 16:55:24.199','2026-08-20 18:34:06.218','2026-08-20 00:00:00.000'),
('184ff63d-63e8-47f5-9928-fdfbd01a1415','INV-202608-84626','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','40d5539e-baf5-4e7c-8c3f-d0eca636b26b','2026-08-07 15:47:31.903',NULL,560.00,28.00,212.80,200.00,972.80,'PAID','2026-08-12 08:05:16.221',NULL,0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-07 15:47:31.903','2026-08-12 08:05:16.221',NULL),
('1d79fdfc-b436-4e00-8e1d-556ee2ab1e46','INV-2026-000004','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','a1f99a69-c36d-4c44-9b9d-918b37396c5d','2026-08-20 09:07:39.707',NULL,6230.00,18.00,1121.40,0.00,7351.40,'UNPAID',NULL,NULL,0,NULL,'deb6ba59-40a2-4388-ac63-b82bb989a21a','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-20 09:07:39.707','2026-08-20 09:15:04.030','2026-08-20 00:00:00.000'),
('236feb97-d3e2-4432-8e52-2e0c4405844e','INV-202608-57227','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','47892e42-6a16-481a-b723-0318321a1e55','2026-08-12 08:32:34.292',NULL,570.00,10.00,77.00,200.05,847.05,'PAID','2026-08-19 12:56:35.478',NULL,0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-12 08:32:34.292','2026-08-19 12:56:35.478',NULL),
('754ee19e-3378-4a89-9f84-9a94f21f15d7','INV-2026-000003','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','3cd81175-228f-4f88-85a3-c440f3001ae3','2026-08-19 15:47:59.992',NULL,6300.00,18.00,1134.00,0.00,7434.00,'UNPAID',NULL,NULL,0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 15:47:59.992','2026-08-19 15:47:59.992','2026-08-19 00:00:00.000'),
('8c498e84-b5a9-4b8c-b816-5564813d917f','INV-2026-000001','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','6b96ce5c-1b49-49e4-a2d2-2dc2f1494431','2026-08-19 10:33:48.601',NULL,1680.00,18.00,302.40,0.00,1982.40,'PAID','2026-08-19 11:03:01.884',NULL,0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 10:33:48.601','2026-08-19 11:03:01.885','2026-08-19 00:00:00.000'),
('c90fa9de-a4ec-415b-828f-a38586bb5898','INV-2026-000002','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','139cc037-afb5-448f-a787-59e374b654e4','2026-08-19 11:13:44.479',NULL,2800.00,18.00,504.00,0.00,3304.00,'PAID','2026-08-19 14:07:17.720',NULL,0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 11:13:44.479','2026-08-19 14:07:17.721','2026-08-19 00:00:00.000'),
('e24540b5-449a-4526-a146-36c0aea34147','INV-2026-000006','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','8872fb06-8fcb-4aad-9187-d1413621a303','2026-08-24 19:00:07.540',NULL,490.00,18.00,88.20,0.00,578.20,'UNPAID',NULL,NULL,0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-24 19:00:07.540','2026-08-24 19:44:57.458','2026-08-24 19:00:07.540');
/*!40000 ALTER TABLE `invoices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payments` (
  `id` varchar(191) NOT NULL,
  `invoice_id` varchar(191) NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `method` varchar(191) DEFAULT NULL,
  `reference` varchar(191) DEFAULT NULL,
  `paid_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `recorded_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `payments_invoice_id_idx` (`invoice_id`),
  CONSTRAINT `payments_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payments`
--

LOCK TABLES `payments` WRITE;
/*!40000 ALTER TABLE `payments` DISABLE KEYS */;
INSERT INTO `payments` VALUES
('1bf187d8-89e9-4d3b-a11e-bbc88e97252a','8c498e84-b5a9-4b8c-b816-5564813d917f',1982.40,'BANK_TRANSFER',NULL,'2026-08-19 11:03:01.883','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 11:03:01.883'),
('39c7bcbf-a31a-4537-a368-60fba31f8179','184ff63d-63e8-47f5-9928-fdfbd01a1415',972.80,'BANK_TRANSFER',NULL,'2026-08-12 08:05:16.219','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-12 08:05:16.220'),
('4f881639-6bc6-4003-bf63-6b1729dc5ee0','139d12aa-e18d-43c4-bd18-0fa2d9350980',2065.00,'BANK_TRANSFER',NULL,'2026-08-20 18:34:06.216','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-20 18:34:06.216'),
('53395c08-6d17-4417-a179-22dc63b1b51e','236feb97-d3e2-4432-8e52-2e0c4405844e',847.05,'BANK_TRANSFER',NULL,'2026-08-19 12:56:35.476','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 12:56:35.477'),
('b2f0b036-f844-4abd-a570-d7510fd70b45','c90fa9de-a4ec-415b-828f-a38586bb5898',3304.00,'BANK_TRANSFER',NULL,'2026-08-19 14:07:17.718','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 14:07:17.719');
/*!40000 ALTER TABLE `payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `platform_invoices`
--

DROP TABLE IF EXISTS `platform_invoices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `platform_invoices` (
  `id` varchar(191) NOT NULL,
  `invoice_number` varchar(191) NOT NULL,
  `warehouse_id` varchar(191) NOT NULL,
  `billing_month` int(11) NOT NULL,
  `billing_year` int(11) NOT NULL,
  `customer_count` int(11) NOT NULL,
  `cost_per_customer` decimal(12,2) NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `status` enum('UNPAID','PAID') NOT NULL DEFAULT 'UNPAID',
  `paid_at` datetime(3) DEFAULT NULL,
  `marked_paid_by` varchar(191) DEFAULT NULL,
  `notes` varchar(191) DEFAULT NULL,
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0,
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_by` varchar(191) DEFAULT NULL,
  `updated_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `platform_invoices_invoice_number_key` (`invoice_number`),
  UNIQUE KEY `platform_invoices_warehouse_id_billing_month_billing_year_key` (`warehouse_id`,`billing_month`,`billing_year`),
  KEY `platform_invoices_warehouse_id_idx` (`warehouse_id`),
  KEY `platform_invoices_status_idx` (`status`),
  CONSTRAINT `platform_invoices_warehouse_id_fkey` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `platform_invoices`
--

LOCK TABLES `platform_invoices` WRITE;
/*!40000 ALTER TABLE `platform_invoices` DISABLE KEYS */;
INSERT INTO `platform_invoices` VALUES
('2370ca80-5900-434d-ba55-270898f5af02','SUB-202608-37922','2ecb0a98-a347-435c-b449-6ca00ee38134',8,2026,1,500.00,500.00,'PAID','2026-08-04 17:11:30.769','0178a3b1-2953-4fef-8bb6-dec646f5997f',NULL,0,NULL,'0178a3b1-2953-4fef-8bb6-dec646f5997f','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-04 16:57:55.258','2026-08-04 17:11:30.769'),
('5f86e609-ae08-4583-bb55-f05dcecbb42d','SUB-202608-26426','e8dd76ad-1f5b-4a06-82cb-e7f5b93923b9',8,2026,1,1000.00,1000.00,'PAID','2026-08-19 13:10:46.384','0178a3b1-2953-4fef-8bb6-dec646f5997f',NULL,0,NULL,'0178a3b1-2953-4fef-8bb6-dec646f5997f','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-04 17:11:00.683','2026-08-19 13:10:46.385'),
('9144f849-9d2d-4439-9c8b-1ac23bcbec1a','SUB-202608-78720','fad44c7b-c725-4a13-9686-62f7acad8250',8,2026,1,500.00,500.00,'PAID','2026-08-04 16:58:14.992','0178a3b1-2953-4fef-8bb6-dec646f5997f',NULL,0,NULL,'0178a3b1-2953-4fef-8bb6-dec646f5997f','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-04 16:57:55.266','2026-08-04 16:58:14.993');
/*!40000 ALTER TABLE `platform_invoices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `platform_settings`
--

DROP TABLE IF EXISTS `platform_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `platform_settings` (
  `id` varchar(191) NOT NULL,
  `key` varchar(191) NOT NULL,
  `value` varchar(191) NOT NULL,
  `updated_at` datetime(3) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `platform_settings_key_key` (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `platform_settings`
--

LOCK TABLES `platform_settings` WRITE;
/*!40000 ALTER TABLE `platform_settings` DISABLE KEYS */;
INSERT INTO `platform_settings` VALUES
('04391809-70a2-4b4b-b81b-01b6bda47968','cost_per_customer','1000','2026-08-04 16:58:29.411','2026-08-02 13:59:29.640');
/*!40000 ALTER TABLE `platform_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_master`
--

DROP TABLE IF EXISTS `product_master`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_master` (
  `id` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `company_name` varchar(191) DEFAULT NULL,
  `sku` varchar(191) DEFAULT NULL,
  `category` varchar(191) DEFAULT NULL,
  `unit` varchar(191) DEFAULT NULL,
  `description` varchar(191) DEFAULT NULL,
  `status` enum('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE',
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0,
  `created_by` varchar(191) DEFAULT NULL,
  `updated_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `product_master_name_company_name_key` (`name`,`company_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_master`
--

LOCK TABLES `product_master` WRITE;
/*!40000 ALTER TABLE `product_master` DISABLE KEYS */;
INSERT INTO `product_master` VALUES
('a65bbabd-0145-47b2-afb3-51e132783dc2','ABC','BCD','asankjd','SASdn','dkasdjbsa','sdfjkndsdjknf','ACTIVE',0,'20728ed1-23a9-4692-9851-3660264ffd41','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-19 10:43:30.433','2026-08-19 10:43:30.433');
/*!40000 ALTER TABLE `product_master` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `refresh_tokens`
--

DROP TABLE IF EXISTS `refresh_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `refresh_tokens` (
  `id` varchar(191) NOT NULL,
  `user_id` varchar(191) NOT NULL,
  `token` varchar(191) NOT NULL,
  `revoked` tinyint(1) NOT NULL DEFAULT 0,
  `expires_at` datetime(3) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `refresh_tokens_token_key` (`token`),
  KEY `refresh_tokens_user_id_idx` (`user_id`),
  CONSTRAINT `refresh_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `refresh_tokens`
--

LOCK TABLES `refresh_tokens` WRITE;
/*!40000 ALTER TABLE `refresh_tokens` DISABLE KEYS */;
INSERT INTO `refresh_tokens` VALUES
('0e9c5744-06ae-4235-ae76-3efb189355f6','deb6ba59-40a2-4388-ac63-b82bb989a21a','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZWI2YmE1OS00MGEyLTQzODgtYWM2My1iODJiYjk4OWEyMWEiLCJ0b2tlbklkIjoiZTU4ZTBlMjctNzcwMi00OTEwLThhMGItZjNiNWRhMjcwYjZiIiwiaWF0IjoxNzg3MjUzNTQ0LCJleH',0,'2026-09-19 19:19:04.000','2026-08-20 19:19:04.794'),
('120cb6c8-3ec5-4964-afd9-e98bf50b9763','1f4eb699-7bd7-4973-a83e-6003c41af65d','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxZjRlYjY5OS03YmQ3LTQ5NzMtYTgzZS02MDAzYzQxYWY2NWQiLCJ0b2tlbklkIjoiN2EyZTU0NmUtZjViOS00ZDAxLTg5YjUtN2Y3NzY0OTM3OWRlIiwiaWF0IjoxNzg1OTIzNDU3LCJleH',0,'2026-09-04 09:50:57.000','2026-08-05 09:50:57.665'),
('13954358-46ed-460a-bcdb-baeea36a3aba','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiOTc5YmZhNzgtMDI3OC00YmJlLWFjMWUtZjZiNTc4MWE1ZTAyIiwiaWF0IjoxNzg3MjE2OTA0LCJleH',0,'2026-09-19 09:08:24.000','2026-08-20 09:08:24.102'),
('15cb8a28-30ea-415d-85a9-4ac60a8cf638','192a8b18-ec93-45ae-b63d-eb47aad96dd4','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxOTJhOGIxOC1lYzkzLTQ1YWUtYjYzZC1lYjQ3YWFkOTZkZDQiLCJ0b2tlbklkIjoiZjc4YTQ1ZWItMzMzZC00OWIzLTllN2UtNjMzYTE1MWVlYzk3IiwiaWF0IjoxNzg3MDc0MDUyLCJleH',0,'2026-09-17 17:27:32.000','2026-08-18 17:27:32.273'),
('17917e1f-2561-43f6-b320-606512f443af','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiMWQ3YTEwMDAtZjM1Ny00NDM3LTk4YjMtOGVkNTk0YjgzNDcyIiwiaWF0IjoxNzg3MDc2ODc0LCJleH',0,'2026-09-17 18:14:34.000','2026-08-18 18:14:34.628'),
('1ae690fa-f70e-4b31-90f7-961e893f5adf','deb6ba59-40a2-4388-ac63-b82bb989a21a','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZWI2YmE1OS00MGEyLTQzODgtYWM2My1iODJiYjk4OWEyMWEiLCJ0b2tlbklkIjoiNWRkZDI2ODAtZjY4Yi00YjliLWIwNjYtNGEyOTc5NzZiMWEyIiwiaWF0IjoxNzg3MTQ1NjE1LCJleH',0,'2026-09-18 13:20:15.000','2026-08-19 13:20:15.598'),
('206a0e11-5a41-42b5-b236-e15f2f39e19e','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiYTk5NzE4M2ItNWY5Zi00NzIxLWExM2UtYTdlNjE2ZDg5NGQ3IiwiaWF0IjoxNzg3MjQ5NzMyLCJleH',0,'2026-09-19 18:15:32.000','2026-08-20 18:15:32.092'),
('23d95bae-7590-4201-b546-fbe7a2173be9','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiMWJiOGQ2MWUtNWE5Ni00NDQ5LTk5ZjgtZDA0YTA4MjQ1ZjU3IiwiaWF0IjoxNzg3NjYxMDI4LCJleH',0,'2026-09-24 12:30:28.000','2026-08-25 12:30:28.399'),
('24e80466-ee5c-4695-8b2b-0e93c80d8278','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiMWZlZTRiMWMtZmNlNy00MWM5LTk5OTMtYjg4MTA5ZGUxZTEzIiwiaWF0IjoxNzg3NTk2NzE2LCJleH',0,'2026-09-23 18:38:36.000','2026-08-24 18:38:36.604'),
('27d525bf-959a-4493-b206-0fa6e18db203','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiZjczNGQ4ZWYtNDFhYS00ZDMwLWI4NzYtNTNlYjcxNDY1MGNjIiwiaWF0IjoxNzg2MDM5MjYxLCJleH',1,'2026-09-05 18:01:01.000','2026-08-06 18:01:01.550'),
('2ad37988-234b-4a0a-ab1b-3fd739c8f166','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiMzBjNmM3YTEtMGQ5YS00NmU3LTlmZTctZDZlMWM1MjBmMWYzIiwiaWF0IjoxNzg2MDEyNzQ4LCJleH',1,'2026-09-05 10:39:08.000','2026-08-06 10:39:08.198'),
('304259be-2412-4b52-9444-f36709e78d90','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiZGIwZTYxMjAtYjE4OC00ZTRiLTg4Y2UtNWU2OTJlMTMwN2RkIiwiaWF0IjoxNzg1ODM5ODYxLCJleH',0,'2026-09-03 10:37:41.000','2026-08-04 10:37:41.329'),
('36378300-f3eb-4d16-8958-e1367c22484f','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiZTYwY2Y5NjAtODZjNy00NGUxLTgyMjktOWIzNTM3OGIyYmViIiwiaWF0IjoxNzg3MTI2MDUzLCJleH',0,'2026-09-18 07:54:13.000','2026-08-19 07:54:13.460'),
('36ad7c69-cede-4358-8311-6c1c00b0f52a','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiNDA5OTBjZmUtMzJlMS00ODIzLWFhYWQtMmE4YmQ2ZTE5MmMwIiwiaWF0IjoxNzg3MjQ0Mzk4LCJleH',0,'2026-09-19 16:46:38.000','2026-08-20 16:46:38.638'),
('370440dd-f692-4b35-966e-54a6e4e11777','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiOThkMmYzMDQtZTFiOC00Zjg1LTlkNzYtNDljYWM5ZmRiZDZkIiwiaWF0IjoxNzg3MjUwMzIzLCJleH',0,'2026-09-19 18:25:23.000','2026-08-20 18:25:23.742'),
('37858e89-8988-44c1-9588-94aad33ce100','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiNGNkNzEzZWYtYjBmMy00MDkwLTkyMzgtZDIzYjQ4NjVhYzVhIiwiaWF0IjoxNzg3MjkxMTUxLCJleH',0,'2026-09-20 05:45:51.000','2026-08-21 05:45:51.461'),
('3a66636a-a0c9-4680-b581-56933b756698','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiODhiYzJhZGEtMGIwOC00ODc0LWEyMGYtZjcwNWM4OGYwMWMxIiwiaWF0IjoxNzg1ODYyNTg4LCJleH',0,'2026-09-03 16:56:28.000','2026-08-04 16:56:28.922'),
('40068f11-223f-4d9a-b6b4-10afc9a65851','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiZDFmZGNmNDgtMjM3Zi00NjY2LTg3NTMtODZhYjk5YjdiNWM0IiwiaWF0IjoxNzg3MjQ5NTQ2LCJleH',0,'2026-09-19 18:12:26.000','2026-08-20 18:12:26.286'),
('43a0ae44-142a-4834-b7c3-1a4612dfc23c','192a8b18-ec93-45ae-b63d-eb47aad96dd4','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxOTJhOGIxOC1lYzkzLTQ1YWUtYjYzZC1lYjQ3YWFkOTZkZDQiLCJ0b2tlbklkIjoiODZmMGY0NmUtNWEyYi00OTlhLTgxZDEtMmVkMGM0ZjQ3ZmNhIiwiaWF0IjoxNzg1Njg5ODAzLCJleH',0,'2026-09-01 16:56:43.000','2026-08-02 16:56:43.325'),
('452095ab-388c-428c-960f-1f2b3d0d0f5e','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiMzU4ZmUzMzUtNTczYi00MTA3LWEzYjUtNWQyYjdmODcyNTNhIiwiaWF0IjoxNzg1ODQwODQyLCJleH',0,'2026-09-03 10:54:02.000','2026-08-04 10:54:02.805'),
('459439a9-be79-4e5a-a15d-24c5576edcc9','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiMDhmZDAxMzMtZDAzNy00M2RlLWIzYTUtZTBmMjYxMzQyOGEyIiwiaWF0IjoxNzg2MDA2MzExLCJleH',1,'2026-09-05 08:51:51.000','2026-08-06 08:51:51.260'),
('48b9c774-7c24-4da3-80dc-eecd7128c0dd','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiYjgwZGMwYjAtM2E4Ni00ZmY4LWE1ZDMtZTQ2OTgzY2JlZmNmIiwiaWF0IjoxNzg2NjE3NTUzLCJleH',1,'2026-09-12 10:39:13.000','2026-08-13 10:39:13.606'),
('48dfe2d7-ea4f-4ab1-bfb0-17197057885d','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiOTk4ZGM5YTgtYTZjMS00YWMyLWFlN2UtOGViY2ZmOTkxNjRiIiwiaWF0IjoxNzg2MDEyOTk0LCJleH',1,'2026-09-05 10:43:14.000','2026-08-06 10:43:14.059'),
('4a85520f-cb87-4bb4-a3e6-7db3405042a6','192a8b18-ec93-45ae-b63d-eb47aad96dd4','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxOTJhOGIxOC1lYzkzLTQ1YWUtYjYzZC1lYjQ3YWFkOTZkZDQiLCJ0b2tlbklkIjoiOWY3NzVmYTUtZTU4Yy00ZThkLTk4M2UtYTI0YzZhMGZmY2VhIiwiaWF0IjoxNzg3MDc0MjEwLCJleH',0,'2026-09-17 17:30:10.000','2026-08-18 17:30:10.231'),
('4afe0bc0-e168-4dba-a290-255a2cf23cfc','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiNjJhYTBlNzYtNjIyNi00MmJhLTg3MDItODM0MjFhMTVmNTEwIiwiaWF0IjoxNzg3MDcwODYxLCJleH',0,'2026-09-17 16:34:21.000','2026-08-18 16:34:21.037'),
('4c67a3fa-839f-48d1-819d-4318d97842da','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiYWJlZjg2MzQtOWI2NS00OWNkLWJkZGQtMTY5OTlkNmQ1N2I5IiwiaWF0IjoxNzg2MTA0Mjg1LCJleH',1,'2026-09-06 12:04:45.000','2026-08-07 12:04:45.582'),
('4eac1f88-236e-4852-9075-83dc74ea543d','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiMzhmNTU1MjUtNTc1MS00ZTU2LWExNDYtNWVmZTQ1OTBlYTYxIiwiaWF0IjoxNzg3MDc1MjcwLCJleH',0,'2026-09-17 17:47:50.000','2026-08-18 17:47:50.350'),
('54f0681d-e36c-4713-8595-8b062fd17c11','1f4eb699-7bd7-4973-a83e-6003c41af65d','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxZjRlYjY5OS03YmQ3LTQ5NzMtYTgzZS02MDAzYzQxYWY2NWQiLCJ0b2tlbklkIjoiMDgwYzYyNGUtOGNjZS00NGFmLWIwYTYtZGZlOGMxZDlmNGU4IiwiaWF0IjoxNzg3MjE2NDEzLCJleH',0,'2026-09-19 09:00:13.000','2026-08-20 09:00:13.295'),
('55d11a1d-88a6-4898-84bf-8726dfb7e6fe','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiZTgwYTVjOWQtNGQ2ZS00YmVkLWI3M2QtMTY4NGVhMjNmMjY1IiwiaWF0IjoxNzg3MTM4MTIxLCJleH',0,'2026-09-18 11:15:21.000','2026-08-19 11:15:21.797'),
('566127a8-e473-419c-b6d5-8db58ae41d67','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiYzkxY2E3YjQtOWU1MC00Yzc0LThkYjctOWQ0NTMwODViZjhmIiwiaWF0IjoxNzg2NTI5NDkyLCJleH',0,'2026-09-11 10:11:32.000','2026-08-12 10:11:32.454'),
('5ca717b0-c218-41ea-bb53-8d93a07be249','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiYmY1Y2U2MTgtNTQwMC00NTM4LWE4MTMtODIyZTk4OTQ5YmE5IiwiaWF0IjoxNzg1ODY0MTIxLCJleH',0,'2026-09-03 17:22:01.000','2026-08-04 17:22:01.667'),
('6014d5a7-a006-458c-9da2-8d4d53511f7d','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiOGUyY2Q5MDEtOTE3Mi00N2FhLTg4MjktZjI2Y2I5NGExZDkyIiwiaWF0IjoxNzg3MTQ0OTIxLCJleH',0,'2026-09-18 13:08:41.000','2026-08-19 13:08:41.521'),
('603bf4a3-c41a-4b6e-9277-c3761fa19940','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiOWIyZDZjNGQtOTc4NC00ODQwLWE0ZjktZjcxOGJkOTM4NGMwIiwiaWF0IjoxNzg3NTk2OTI4LCJleH',0,'2026-09-23 18:42:08.000','2026-08-24 18:42:08.576'),
('61edb78d-48f2-4faf-869f-6695dc3b36a6','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiM2E4NGFmMmYtMGNlMy00M2JhLTk2NTYtZjNlMDdkMTFiZjk3IiwiaWF0IjoxNzg3MTQ3OTExLCJleH',0,'2026-09-18 13:58:31.000','2026-08-19 13:58:31.443'),
('72ab47cf-d131-42cd-8e19-607813e4e425','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiMjVmZjRlM2QtZjM5Yi00M2MyLWE2MDMtOTg5MzAyM2Q2Nzg4IiwiaWF0IjoxNzg2NjMyOTUxLCJleH',1,'2026-09-12 14:55:51.000','2026-08-13 14:55:51.876'),
('7395396b-a0e7-4f3d-adfd-06323ab483d9','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiZDIyMmQ3NTktYzk3Ny00MTBjLTkxOWMtNDI5YmM1YWQ1MGYxIiwiaWF0IjoxNzg2NzI1MTU3LCJleH',1,'2026-09-13 16:32:37.000','2026-08-14 16:32:37.897'),
('745fec92-4d10-403c-b1a1-ccb3b58337ba','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiYjQwYjYyYWMtN2ZlMy00YjBhLWE4MjgtMGVlNDU1M2VhMzEzIiwiaWF0IjoxNzg2MDA2MDEzLCJleH',1,'2026-09-05 08:46:53.000','2026-08-06 08:46:53.211'),
('77d93f6e-ecce-4815-921e-8b2f01ee8969','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiZTBjNWZiYTEtNWQ2Ny00MWVkLTk4ZWQtNjRhOWUwZGQ0YzhhIiwiaWF0IjoxNzg2NTI1NDgyLCJleH',0,'2026-09-11 09:04:42.000','2026-08-12 09:04:42.258'),
('7cdada8e-7709-4613-b0bf-372283b574ea','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiMjc1N2EzNDItZjQ0MS00ZjBiLTlkZTUtODlmODM5ZmMyOTJkIiwiaWF0IjoxNzg2NDQ1NDIwLCJleH',1,'2026-09-10 10:50:20.000','2026-08-11 10:50:20.725'),
('7e78bfd2-03e8-4a0f-b700-18a52fb225c0','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiNWIwYzI3YjktZWNjOS00NWY2LWFkYjctNjc0NjdlZWIyMTYxIiwiaWF0IjoxNzg3MjQ5MzA3LCJleH',0,'2026-09-19 18:08:27.000','2026-08-20 18:08:27.336'),
('82491ab0-53d7-4f58-a0c5-df08a87c640f','deb6ba59-40a2-4388-ac63-b82bb989a21a','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZWI2YmE1OS00MGEyLTQzODgtYWM2My1iODJiYjk4OWEyMWEiLCJ0b2tlbklkIjoiZWEyYjA4MzgtZWRmMC00NGMyLWJmNjktMjQ3NmRkOGNkZmY5IiwiaWF0IjoxNzg3MjE2MTU3LCJleH',0,'2026-09-19 08:55:57.000','2026-08-20 08:55:57.861'),
('8448b92f-0740-4bd6-a368-f40be8b0d9a6','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiYmFkNmU4NDUtN2E5YS00NmJlLWIyMjItZmFkMGVlNmExZDEwIiwiaWF0IjoxNzg2NzExMDg2LCJleH',1,'2026-09-13 12:38:06.000','2026-08-14 12:38:06.397'),
('901055bb-298a-4427-87f6-76d8bdc44f31','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiN2VlNmJkYjktY2E0MS00YjgyLWI0M2EtZjExZjY4NzNkYjFhIiwiaWF0IjoxNzg3MDcxNTk3LCJleH',0,'2026-09-17 16:46:37.000','2026-08-18 16:46:37.879'),
('90cfd94c-d99f-4403-be52-ace1618c39b3','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiZjAzNjdmYTQtYzFlZS00NzliLWI1YTUtMDc1Yzk1ZWY2ZWMzIiwiaWF0IjoxNzg3MjE3MjcxLCJleH',0,'2026-09-19 09:14:31.000','2026-08-20 09:14:31.283'),
('934deb9b-5b2b-45e7-a637-daea355733ff','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiZDY0NDBhOWItZWVlNi00YWY2LWJhMzEtNjI0MmZmZTY4MGEwIiwiaWF0IjoxNzg2MDEzNTMzLCJleH',1,'2026-09-05 10:52:13.000','2026-08-06 10:52:13.694'),
('97510834-6711-4575-9e20-5af7481e39cd','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiOThmZGE1ZDgtMTgzMy00ZDZlLWI1M2QtMTNlNjMxYzE0MDQ0IiwiaWF0IjoxNzg3Mjk2NTc0LCJleH',0,'2026-09-20 07:16:14.000','2026-08-21 07:16:14.802'),
('99f0b54b-157e-45b0-afe5-576d51102bb4','7dda3d4e-f13c-48d1-83db-c8d93206e3ac','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI3ZGRhM2Q0ZS1mMTNjLTQ4ZDEtODNkYi1jOGQ5MzIwNmUzYWMiLCJ0b2tlbklkIjoiZDQxZDU2YmYtYzg4YS00NzhmLTgxYTItZWUxYjMyMzlkNzlhIiwiaWF0IjoxNzg1ODYzMDYzLCJleH',0,'2026-09-03 17:04:23.000','2026-08-04 17:04:23.197'),
('9d33eb71-2b28-49c8-b857-34d58869983c','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiMDBiNzRlNzQtMmU5MS00MTFhLTlhNjMtMGY5YjAxOWExZmM2IiwiaWF0IjoxNzg3MjQ5OTY3LCJleH',0,'2026-09-19 18:19:27.000','2026-08-20 18:19:27.424'),
('9d421ada-3b2a-4adf-8600-964587104f06','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiNjdlMTAzYTMtODFhOS00ZjFlLTliZjgtNmM2YjIwYTY2NDExIiwiaWF0IjoxNzg3MjQ5NDcxLCJleH',0,'2026-09-19 18:11:11.000','2026-08-20 18:11:11.001'),
('a06b187d-05be-454a-b348-977cdf04d416','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiYWI2NmMxOTctMTQ5Zi00NzEzLWJiZWUtYWNkMzQxYTU2MDMxIiwiaWF0IjoxNzg3NjAwODU1LCJleH',0,'2026-09-23 19:47:35.000','2026-08-24 19:47:35.242'),
('a22c7ddf-dbb6-4d5b-81a7-b907948d04c5','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiZDY3MDgwZjItODRlYy00NmYxLTg2MWUtYTdiZDMzZDAyYWVjIiwiaWF0IjoxNzg1ODYyMjA4LCJleH',0,'2026-09-03 16:50:08.000','2026-08-04 16:50:08.619'),
('a4e63ee8-dcbc-478a-99f2-22805cd78c3f','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiOWQ4OTUyOGQtOTVhNC00ZGI0LWEzNjQtY2IzNWEzMjZmODRhIiwiaWF0IjoxNzg2NjE3MTYyLCJleH',1,'2026-09-12 10:32:42.000','2026-08-13 10:32:42.115'),
('a5cccc2e-09fe-48a0-bab2-54814cf7cbfe','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiOTMxZjMyNzctZTliNC00YjE4LTk2NzQtZDVkNzZhNWRlNzVjIiwiaWF0IjoxNzg3MjUwODIwLCJleH',0,'2026-09-19 18:33:40.000','2026-08-20 18:33:40.399'),
('a5dc63b6-df35-4a24-aa2f-ab0334dcee5e','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiZDg2ZWNlYTEtMjU3Ni00YzhmLTkxNzctMmQ3ZTQ2YWI5ZjAyIiwiaWF0IjoxNzg1ODQwMzY5LCJleH',0,'2026-09-03 10:46:09.000','2026-08-04 10:46:09.565'),
('a8ffb929-d77d-4b67-b955-87c54207b1b9','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiM2MwMzRhNDctYzMxYy00NDk5LTg0Y2MtMzcxOGMwYTFjMDE4IiwiaWF0IjoxNzg1NjkyMzI5LCJleH',0,'2026-09-01 17:38:49.000','2026-08-02 17:38:49.232'),
('ab5fa792-79ad-4e31-bb1f-b3935b11f760','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiYmQwYmYxYWQtMmQyOC00NWFkLTkzZTAtYmI0ZTAzM2VlMjFiIiwiaWF0IjoxNzg3Njc0MjI2LCJleH',0,'2026-09-24 16:10:26.000','2026-08-25 16:10:26.604'),
('af706aa8-0da9-4533-8209-911275c278ae','deb6ba59-40a2-4388-ac63-b82bb989a21a','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZWI2YmE1OS00MGEyLTQzODgtYWM2My1iODJiYjk4OWEyMWEiLCJ0b2tlbklkIjoiMzFiMjFlMzctMjI5Yy00YTQ4LTgwODAtYzk2OTJiY2RhZjE2IiwiaWF0IjoxNzg1NjkyOTM1LCJleH',0,'2026-09-01 17:48:55.000','2026-08-02 17:48:55.011'),
('bbce910b-780f-4786-980d-e3d7c6dab414','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiMjRhNjY5OWQtOWMwYy00OTM2LWJhYzEtNTMyZjY5NzQ5MmMxIiwiaWF0IjoxNzg2NjQyODQxLCJleH',0,'2026-09-12 17:40:41.000','2026-08-13 17:40:41.621'),
('beb89f06-27ac-49ce-b519-665838a94c3d','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiNzg4ZmRhYzYtZDkyOC00OWI5LWIxYWUtYzg0MTc5ZDE1Yzc4IiwiaWF0IjoxNzg2NTIxNzAxLCJleH',0,'2026-09-11 08:01:41.000','2026-08-12 08:01:41.118'),
('bfaf0f5e-8255-47fe-aff3-8532f1fc5ed9','192a8b18-ec93-45ae-b63d-eb47aad96dd4','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxOTJhOGIxOC1lYzkzLTQ1YWUtYjYzZC1lYjQ3YWFkOTZkZDQiLCJ0b2tlbklkIjoiMzEwZGM4ZGQtNzVlYS00ODRmLTkzMjQtMTljYjI2NDhhYTI5IiwiaWF0IjoxNzg3MDQ4Njg1LCJleH',0,'2026-09-17 10:24:45.000','2026-08-18 10:24:45.337'),
('c022d07c-377c-483b-bfce-8b040cb07858','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiNGJhMzY0MzctMjlhOC00MDY2LWFjMTktNTE5YmI3OWQ2N2IzIiwiaWF0IjoxNzg2MTE3NTI1LCJleH',0,'2026-09-06 15:45:25.000','2026-08-07 15:45:25.245'),
('cb528aa4-dd63-4439-a399-414112714288','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiZTI1NzRlNGEtMjM3MS00OTFjLTllZTEtNDE2YTcyZDVlOGU2IiwiaWF0IjoxNzg3MjM4MzYzLCJleH',0,'2026-09-19 15:06:03.000','2026-08-20 15:06:03.429'),
('ce2dd07b-d070-47cd-8880-c3a4aa6cf740','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiNjRkYWNkOGQtOGNjZi00MWJlLThlYmUtNWIyZDExZTI0MDI1IiwiaWF0IjoxNzg2MDEyMzM0LCJleH',1,'2026-09-05 10:32:14.000','2026-08-06 10:32:14.685'),
('cfb07b7b-8c99-4c80-ab83-25b5082f7dcd','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiMDg1MDFlMGEtOGExYi00MjNkLWJlODgtYjA4YTUyODdiYjUwIiwiaWF0IjoxNzg2Njk4NDYyLCJleH',0,'2026-09-13 09:07:42.000','2026-08-14 09:07:42.870'),
('da27d7d9-f054-484a-b6f6-01b45e777e84','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiZmM0NTFkODAtODg4ZS00Y2U5LWE3MjItY2UyNWUyMjMyNzg4IiwiaWF0IjoxNzg2NjIyMDg4LCJleH',1,'2026-09-12 11:54:48.000','2026-08-13 11:54:48.784'),
('dd39f5a1-71a3-4c47-b220-2e08c2f74d7d','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiMGM0MDlmNmQtNjhkMS00MGJiLThjMTMtNjRkM2FhMWM1MGVhIiwiaWF0IjoxNzg1ODM5Mzg1LCJleH',0,'2026-09-03 10:29:45.000','2026-08-04 10:29:45.157'),
('dd7e45cf-6538-4bcc-84ec-56411ab0b894','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiYTQ3NGFlYWYtMGYxMS00NGFhLWFmY2UtZDA2MmIyZjdhMjRhIiwiaWF0IjoxNzg3NjczNDMwLCJleH',0,'2026-09-24 15:57:10.000','2026-08-25 15:57:10.613'),
('ddf8bc16-3b46-4d76-8a08-52f72c780ffa','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiZmUwNDQ4NGQtOTFjMS00YjcyLWFjMmUtNWI2OGFjYTc5NWZjIiwiaWF0IjoxNzg2NTI2MzY3LCJleH',0,'2026-09-11 09:19:27.000','2026-08-12 09:19:27.583'),
('e0dc6b05-c38e-4313-bbea-7e21e1e280f3','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiMTQ5ZmEyZjMtMTZkZS00MjBlLWIxNzUtNTk1MzgyMDEwZDBhIiwiaWF0IjoxNzg3MjE2MDgwLCJleH',0,'2026-09-19 08:54:40.000','2026-08-20 08:54:40.456'),
('e8283efa-5085-4689-a992-31116c0addf9','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiMzgwMGRmMWEtYjc3Yi00YzJhLTkxOTktNjM2NGIyYjQ0YWEzIiwiaWF0IjoxNzg2NjE2MTM3LCJleH',1,'2026-09-12 10:15:37.000','2026-08-13 10:15:37.316'),
('e86dcf2b-9ccb-4b5e-b73c-4b84ba703f9c','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiZmE5ZTc2OWUtNzk1MS00MGQ1LTljNTAtN2JjNDgzMjFjZDJkIiwiaWF0IjoxNzg3Mjg5NTI0LCJleH',0,'2026-09-20 05:18:44.000','2026-08-21 05:18:44.628'),
('eb6bef57-d65e-459c-818c-0fd075c43f0c','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiYzdhOGJlODUtNmMxNC00MjZjLTliMDEtZTExYjQ5ODIzZDIwIiwiaWF0IjoxNzg3MTM5OTYyLCJleH',0,'2026-09-18 11:46:02.000','2026-08-19 11:46:02.648'),
('ec342a0c-d907-42f4-9b50-fd487ce35d34','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiMmE2ZTc3NTktMzgzYi00NTY1LWIwYTctNTNlM2QwMTY5NWM0IiwiaWF0IjoxNzg3NjUxMzM4LCJleH',0,'2026-09-24 09:48:58.000','2026-08-25 09:48:58.710'),
('ed41eb11-8e66-48bc-bad8-410a637ab2cb','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiNmEwZjY1NzUtYzA0Ni00MjY4LWJlOTYtNDdkNWY3YWE3ZWNiIiwiaWF0IjoxNzg3MTQ1NTM0LCJleH',0,'2026-09-18 13:18:54.000','2026-08-19 13:18:54.354'),
('f0a30255-8483-4150-ab4a-4cf3e9369ea8','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiZmUxMzUxZjItYTgyZi00YTY1LTg4ZTItMDg2ZDg4MDhiOTkwIiwiaWF0IjoxNzg1ODQxNDc5LCJleH',0,'2026-09-03 11:04:39.000','2026-08-04 11:04:39.681'),
('f71c82b2-56a1-409b-9d7e-421320af1205','deb6ba59-40a2-4388-ac63-b82bb989a21a','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZWI2YmE1OS00MGEyLTQzODgtYWM2My1iODJiYjk4OWEyMWEiLCJ0b2tlbklkIjoiZTA0ZTBjOTEtZjk5YS00YmU3LWIwYTEtNjA2ZjMxN2RlMzI5IiwiaWF0IjoxNzg1Njk2NTIyLCJleH',0,'2026-09-01 18:48:42.000','2026-08-02 18:48:42.894'),
('fc4c98e4-03d0-4d98-9401-f274fb404ff7','0178a3b1-2953-4fef-8bb6-dec646f5997f','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTc4YTNiMS0yOTUzLTRmZWYtOGJiNi1kZWM2NDZmNTk5N2YiLCJ0b2tlbklkIjoiZTk4NDFhYTEtM2M2OC00MTViLThiYTEtZjg1YzU1YTAwYTE1IiwiaWF0IjoxNzg3MDY0NDE2LCJleH',0,'2026-09-17 14:46:56.000','2026-08-18 14:46:56.467'),
('fccfe0d6-d736-41d6-bc2c-10d5c690ad19','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiM2Q4ZGYzMDItYWJmNi00ZWNiLTg0OTItMGViM2M1MjYzMGRkIiwiaWF0IjoxNzg2MDEyMTI1LCJleH',1,'2026-09-05 10:28:45.000','2026-08-06 10:28:45.858'),
('fd51a961-e264-4d67-b56b-4da7ad923831','8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI4ZmVlOGYwZi00ZTJmLTQyMTUtYjU3ZC02ZmJkZjEyM2QwZTYiLCJ0b2tlbklkIjoiYTFmOTNhZTgtMmNjYS00MTAyLWFmMGEtMjNhZGQ2MDE0YTdkIiwiaWF0IjoxNzg2NzI0MDQ0LCJleH',1,'2026-09-13 16:14:04.000','2026-08-14 16:14:04.706'),
('fd551b15-2bd4-49cb-aa6b-0e5e65cadb84','20728ed1-23a9-4692-9851-3660264ffd41','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyMDcyOGVkMS0yM2E5LTQ2OTItOTg1MS0zNjYwMjY0ZmZkNDEiLCJ0b2tlbklkIjoiMDQyY2YyNWItNTg4YS00ZTBjLWI2YjItZjdmNjhjYmM1YmI0IiwiaWF0IjoxNzg3NjM5ODIwLCJleH',0,'2026-09-24 06:37:00.000','2026-08-25 06:37:00.321');
/*!40000 ALTER TABLE `refresh_tokens` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `roles`
--

DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `id` varchar(191) NOT NULL,
  `name` enum('SUPER_ADMIN','WAREHOUSE_ADMIN','CUSTOMER') NOT NULL,
  `description` varchar(191) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `roles_name_key` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` VALUES
('3f310614-ebb7-4177-9390-871aa4b19367','WAREHOUSE_ADMIN','Warehouse Administrator (tenant admin)','2026-08-02 13:59:29.535','2026-08-02 16:53:03.937'),
('624f2d32-32cf-45ea-9ad4-219e7550999c','CUSTOMER','Customer (Mobile App User)','2026-08-02 13:59:29.537','2026-08-02 16:53:03.938'),
('7ec2af0d-7b1b-4a3c-a54e-5c8fda74fcda','SUPER_ADMIN','Platform Super Administrator','2026-08-02 13:59:29.532','2026-08-02 16:53:03.934');
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` varchar(191) NOT NULL,
  `email` varchar(191) NOT NULL,
  `password_hash` varchar(191) NOT NULL,
  `full_name` varchar(191) NOT NULL,
  `mobile` varchar(191) DEFAULT NULL,
  `status` enum('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE',
  `must_change_password` tinyint(1) NOT NULL DEFAULT 0,
  `role_id` varchar(191) NOT NULL,
  `warehouse_id` varchar(191) DEFAULT NULL,
  `customer_id` varchar(191) DEFAULT NULL,
  `last_login_at` datetime(3) DEFAULT NULL,
  `password_reset_token` varchar(191) DEFAULT NULL,
  `password_reset_expires_at` datetime(3) DEFAULT NULL,
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0,
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_by` varchar(191) DEFAULT NULL,
  `updated_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_key` (`email`),
  KEY `users_role_id_idx` (`role_id`),
  KEY `users_warehouse_id_idx` (`warehouse_id`),
  KEY `users_customer_id_idx` (`customer_id`),
  KEY `users_email_idx` (`email`),
  CONSTRAINT `users_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `users_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `users_warehouse_id_fkey` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES
('0178a3b1-2953-4fef-8bb6-dec646f5997f','admin@stockanize.com','$2a$12$J0ezenTfAjLNs4Ca8/dw5eIpvw20lGnei27tDMg1erg4zTf2kHJ72','Super Admin',NULL,'ACTIVE',0,'7ec2af0d-7b1b-4a3c-a54e-5c8fda74fcda',NULL,NULL,'2026-08-20 08:54:40.450',NULL,NULL,0,NULL,NULL,NULL,'2026-08-02 13:59:29.637','2026-08-20 08:54:40.450'),
('192a8b18-ec93-45ae-b63d-eb47aad96dd4','arabindajena79@gmail.com','$2a$10$qcKcgWiYUOUx4CLcesNSCemLf.r94.sTC8Sy6Wfm81uahmJzyhj/G','Super Admin',NULL,'ACTIVE',0,'3f310614-ebb7-4177-9390-871aa4b19367',NULL,NULL,'2026-08-18 17:30:10.227',NULL,NULL,0,NULL,NULL,NULL,'2026-08-02 16:53:04.038','2026-08-18 17:30:10.227'),
('1f4eb699-7bd7-4973-a83e-6003c41af65d','divagra1212@gmail.com','$2a$10$xSmHxQffRR3V1kvoHosZyOobaEslrCSYGaW/.BWBT7x6FlFqp08Di','Rahul','8449807302','ACTIVE',1,'624f2d32-32cf-45ea-9ad4-219e7550999c','fad44c7b-c725-4a13-9686-62f7acad8250','d6547393-1f90-49c1-bace-bc5b914d9ed1','2026-08-20 09:00:13.290',NULL,NULL,0,NULL,'deb6ba59-40a2-4388-ac63-b82bb989a21a','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-02 17:50:32.128','2026-08-20 09:00:13.291'),
('20728ed1-23a9-4692-9851-3660264ffd41','sandeepkumarjha94@yahoo.com','$2a$10$9KuIzAjBT69FSjr.HJLY5u9LBMdmZAgOkNcJtDk0pXpVGG0ovZPgK','Rinku Singh','89822723729','ACTIVE',1,'3f310614-ebb7-4177-9390-871aa4b19367','2ecb0a98-a347-435c-b449-6ca00ee38134',NULL,'2026-08-25 16:10:26.600',NULL,NULL,0,NULL,'0178a3b1-2953-4fef-8bb6-dec646f5997f','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-04 10:52:05.032','2026-08-25 16:10:26.601'),
('7dda3d4e-f13c-48d1-83db-c8d93206e3ac','rahult301@gmail.com','$2a$10$QuGopMBb6dQQjjVXK8FXt.83aavO11r.wySh0CN/OfC/M1PChCra2','Rahul','9930430845','ACTIVE',1,'3f310614-ebb7-4177-9390-871aa4b19367','e8dd76ad-1f5b-4a06-82cb-e7f5b93923b9',NULL,'2026-08-04 17:04:23.193',NULL,NULL,0,NULL,'0178a3b1-2953-4fef-8bb6-dec646f5997f','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-04 17:02:24.847','2026-08-04 17:04:23.194'),
('8fee8f0f-4e2f-4215-b57d-6fbdf123d0e6','sandeepkumarjha50@gmail.com','$2a$10$HtGAITEgSqQc2U43faPK/eq3NasWZdZ.OPZbexFAuN3.XWgSbb3cC','Ram','8449807302','ACTIVE',0,'624f2d32-32cf-45ea-9ad4-219e7550999c','2ecb0a98-a347-435c-b449-6ca00ee38134','960a15d8-f5ed-440b-b724-a9f7e681a194','2026-08-24 18:42:08.572',NULL,NULL,0,NULL,'20728ed1-23a9-4692-9851-3660264ffd41','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-04 10:56:36.105','2026-08-24 18:42:08.572'),
('deb6ba59-40a2-4388-ac63-b82bb989a21a','guptadivyanshu877@gmail.com','$2a$10$HRDrlrouRKYDqUVW26J30.z6ZECKMPcjExuCbL2hlSCIxXHqIKsty','Sandeep Jha','7534822815','ACTIVE',1,'3f310614-ebb7-4177-9390-871aa4b19367','fad44c7b-c725-4a13-9686-62f7acad8250',NULL,'2026-08-20 19:19:04.790','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZWI2YmE1OS00MGEyLTQzODgtYWM2My1iODJiYjk4OWEyMWEiLCJwdXJwb3NlIjoicmVzZXQiLCJpYXQiOjE3ODcxNDUzMzYsImV4cCI6MTc4NzE0ODkzNn0.buq_WRk3NZnWQ8JXZeDICR','2026-08-19 14:15:36.430',0,NULL,'0178a3b1-2953-4fef-8bb6-dec646f5997f','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-02 17:45:58.075','2026-08-20 19:19:04.791'),
('fef53fbc-ba44-4f7a-9255-78c635202b23','rahulk3981@gmail.com','$2a$10$8.HrdHo5eBu0StY5qqxCFONl.Y0VBy1a5hLIUQK3Rz7Axb/gMmJdC','Sanjay','9930439845','ACTIVE',1,'624f2d32-32cf-45ea-9ad4-219e7550999c','e8dd76ad-1f5b-4a06-82cb-e7f5b93923b9','01103662-9c97-41d7-8b33-1abd726cbfaf',NULL,NULL,NULL,0,NULL,'7dda3d4e-f13c-48d1-83db-c8d93206e3ac','7dda3d4e-f13c-48d1-83db-c8d93206e3ac','2026-08-04 17:07:22.976','2026-08-04 17:07:22.976');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `warehouse_profiles`
--

DROP TABLE IF EXISTS `warehouse_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `warehouse_profiles` (
  `id` varchar(191) NOT NULL,
  `warehouse_id` varchar(191) NOT NULL,
  `gst_number` varchar(191) DEFAULT NULL,
  `pan_number` varchar(191) DEFAULT NULL,
  `company_name` varchar(191) DEFAULT NULL,
  `billing_address` varchar(191) DEFAULT NULL,
  `city` varchar(191) DEFAULT NULL,
  `state` varchar(191) DEFAULT NULL,
  `country` varchar(191) DEFAULT NULL,
  `pincode` varchar(191) DEFAULT NULL,
  `timezone` varchar(191) NOT NULL DEFAULT 'Asia/Kolkata',
  `currency` varchar(191) NOT NULL DEFAULT 'INR',
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `warehouse_profiles_warehouse_id_key` (`warehouse_id`),
  CONSTRAINT `warehouse_profiles_warehouse_id_fkey` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouse_profiles`
--

LOCK TABLES `warehouse_profiles` WRITE;
/*!40000 ALTER TABLE `warehouse_profiles` DISABLE KEYS */;
INSERT INTO `warehouse_profiles` VALUES
('9103d694-eef6-4852-8043-27714c9b348f','2ecb0a98-a347-435c-b449-6ca00ee38134','27AAACW1234F1Z5','AAACW1234F',NULL,'Juhu, Mumbai','Mumbai','Maharashtra','India','400049','Asia/Kolkata','INR','2026-08-04 10:52:05.029','2026-08-25 11:59:01.711'),
('ad380548-ec67-41c7-88c0-567e2da9058f','e8dd76ad-1f5b-4a06-82cb-e7f5b93923b9',NULL,NULL,NULL,'Mumbai',NULL,NULL,'India',NULL,'Asia/Kolkata','INR','2026-08-04 17:02:24.844','2026-08-04 17:02:24.844'),
('b7763f95-b92d-4fc5-80d6-f08ceae9734a','fad44c7b-c725-4a13-9686-62f7acad8250',NULL,NULL,NULL,'Mau, Indore',NULL,NULL,'India',NULL,'Asia/Kolkata','INR','2026-08-02 17:45:58.070','2026-08-02 17:45:58.070');
/*!40000 ALTER TABLE `warehouse_profiles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `warehouses`
--

DROP TABLE IF EXISTS `warehouses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `warehouses` (
  `id` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `logo_url` varchar(191) DEFAULT NULL,
  `contact_person_name` varchar(191) NOT NULL,
  `email` varchar(191) NOT NULL,
  `mobile` varchar(191) NOT NULL,
  `alternate_contact_number` varchar(191) DEFAULT NULL,
  `address` varchar(191) NOT NULL,
  `free_trial_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `trial_start_date` datetime(3) DEFAULT NULL,
  `trial_end_date` datetime(3) DEFAULT NULL,
  `status` enum('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE',
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0,
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_by` varchar(191) DEFAULT NULL,
  `updated_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `warehouses_email_key` (`email`),
  KEY `warehouses_status_idx` (`status`),
  KEY `warehouses_email_idx` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouses`
--

LOCK TABLES `warehouses` WRITE;
/*!40000 ALTER TABLE `warehouses` DISABLE KEYS */;
INSERT INTO `warehouses` VALUES
('2ecb0a98-a347-435c-b449-6ca00ee38134','Mumbai Jha Warehouse ',NULL,'Rinku Singh','sandeepkumarjha94@yahoo.com','89822723729',NULL,'Juhu, Mumbai',0,'2026-08-04 00:00:00.000','2026-09-04 00:00:00.000','ACTIVE',0,NULL,'0178a3b1-2953-4fef-8bb6-dec646f5997f','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-04 10:52:05.029','2026-08-04 17:00:05.050'),
('e8dd76ad-1f5b-4a06-82cb-e7f5b93923b9','Mumbai Warehouse',NULL,'Rahul','rahult301@gmail.com','9930430845',NULL,'Mumbai',0,NULL,NULL,'ACTIVE',0,NULL,'0178a3b1-2953-4fef-8bb6-dec646f5997f','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-04 17:02:24.844','2026-08-04 17:02:24.844'),
('fad44c7b-c725-4a13-9686-62f7acad8250','Sandeep Warehouse ',NULL,'Sandeep Jha','guptadivyanshu877@gmail.com','7534822815',NULL,'Mau, Indore',1,'2026-08-02 00:00:00.000','2026-08-05 00:00:00.000','ACTIVE',0,NULL,'0178a3b1-2953-4fef-8bb6-dec646f5997f','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-02 17:45:58.070','2026-08-02 17:45:58.070');
/*!40000 ALTER TABLE `warehouses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `whatsapp_logs`
--

DROP TABLE IF EXISTS `whatsapp_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `whatsapp_logs` (
  `id` varchar(191) NOT NULL,
  `to_phone` varchar(191) NOT NULL,
  `message` varchar(191) NOT NULL,
  `share_link` varchar(191) NOT NULL,
  `created_by` varchar(191) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `whatsapp_logs_to_phone_idx` (`to_phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `whatsapp_logs`
--

LOCK TABLES `whatsapp_logs` WRITE;
/*!40000 ALTER TABLE `whatsapp_logs` DISABLE KEYS */;
INSERT INTO `whatsapp_logs` VALUES
('4068d021-a64f-45c6-94dc-8e7a3de12349','9930430845','*Welcome to Stockanize WMS!*\n\nWarehouse: *Mumbai Warehouse*\nLogin: https://stockanize.com/warehouse/login\nEmail: rahult301@gmail.com\nTemp Password: F&n5vcNTf#\n\nPlease change your password aft','https://wa.me/9930430845?text=*Welcome%20to%20Stockanize%20WMS!*%0A%0AWarehouse%3A%20*Mumbai%20Warehouse*%0ALogin%3A%20https%3A%2F%2Fstockanize.com%2Fwarehouse%2Flogin%0AEmail%3A%20rahult301%','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-04 17:02:25.478'),
('4429f7f8-83e0-4ca4-a107-c52c09c14d70','7534822815','*Welcome to Stockanize WMS!*\n\nWarehouse: *Sandeep Warehouse *\nLogin: https://stockanize.com/warehouse/login\nEmail: guptadivyanshu877@gmail.com\nTemp Password: PbaU49Bc!C\n\nPlease change your pa','https://wa.me/7534822815?text=*Welcome%20to%20Stockanize%20WMS!*%0A%0AWarehouse%3A%20*Sandeep%20Warehouse%20*%0ALogin%3A%20https%3A%2F%2Fstockanize.com%2Fwarehouse%2Flogin%0AEmail%3A%20guptad','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-02 17:46:13.804'),
('5adb9d1b-5aaa-4197-8047-4599de6a0a7f','9930439845','*Welcome to Swastik Warehouse on Stockanize!*\n\nMobile App: https://stockanize.com/download\nWeb Login: https://stockanize.com/customer/login\nEmail: rahulk3981@gmail.com\nTemp Password: %e@r7nh6','https://wa.me/9930439845?text=*Welcome%20to%20Swastik%20Warehouse%20on%20Stockanize!*%0A%0AMobile%20App%3A%20https%3A%2F%2Fstockanize.com%2Fdownload%0AWeb%20Login%3A%20https%3A%2F%2Fstockaniz','7dda3d4e-f13c-48d1-83db-c8d93206e3ac','2026-08-04 17:07:24.885'),
('5c279480-7fb2-4588-b978-0eef51e1e71f','8449807302','*Welcome to Reliance-Rahul on Stockanize!*\n\nMobile App: https://stockanize.com/download\nWeb Login: https://stockanize.com/customer/login\nEmail: divagra1212@gmail.com\nTemp Password: bQ%y%B4A4b','https://wa.me/8449807302?text=*Welcome%20to%20Reliance-Rahul%20on%20Stockanize!*%0A%0AMobile%20App%3A%20https%3A%2F%2Fstockanize.com%2Fdownload%0AWeb%20Login%3A%20https%3A%2F%2Fstockanize.com','deb6ba59-40a2-4388-ac63-b82bb989a21a','2026-08-02 17:50:32.571'),
('6ba5815c-d7ec-4b1c-9011-d99f40821854','89822723729','*Welcome to Stockanize WMS!*\n\nWarehouse: *Mumbai Jha Warehouse *\nLogin: https://stockanize.com/warehouse/login\nEmail: sandeepkumarjha94@yahoo.com\nTemp Password: @#7YSb&kE2\n\nPlease change your','https://wa.me/89822723729?text=*Welcome%20to%20Stockanize%20WMS!*%0A%0AWarehouse%3A%20*Mumbai%20Jha%20Warehouse%20*%0ALogin%3A%20https%3A%2F%2Fstockanize.com%2Fwarehouse%2Flogin%0AEmail%3A%20','0178a3b1-2953-4fef-8bb6-dec646f5997f','2026-08-04 10:52:10.434'),
('9dade5dc-a638-4f5c-92e6-7d532411d6ca','8449807302','*Welcome to Relaince Jio on Stockanize!*\n\nMobile App: https://stockanize.com/download\nWeb Login: https://stockanize.com/customer/login\nEmail: sandeepkumarjha50@gmail.com\nTemp Password: 98kYfj','https://wa.me/8449807302?text=*Welcome%20to%20Relaince%20Jio%20on%20Stockanize!*%0A%0AMobile%20App%3A%20https%3A%2F%2Fstockanize.com%2Fdownload%0AWeb%20Login%3A%20https%3A%2F%2Fstockanize.com','20728ed1-23a9-4692-9851-3660264ffd41','2026-08-04 10:56:36.546');
/*!40000 ALTER TABLE `whatsapp_logs` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*M!100616 SET NOTE_VERBOSITY=@OLD_NOTE_VERBOSITY */;

-- Dump completed on 2026-08-26 16:34:48
