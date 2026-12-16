CREATE DATABASE  IF NOT EXISTS `cinema_booking` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `cinema_booking`;
-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: cinema_booking
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `booking_combos`
--

DROP TABLE IF EXISTS `booking_combos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `booking_combos` (
  `id` int NOT NULL AUTO_INCREMENT,
  `booking_id` int NOT NULL,
  `combo_id` int NOT NULL,
  `quantity` int NOT NULL,
  `unit_price` decimal(12,0) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `booking_id` (`booking_id`,`combo_id`),
  KEY `combo_id` (`combo_id`),
  CONSTRAINT `booking_combos_ibfk_1` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `booking_combos_ibfk_2` FOREIGN KEY (`combo_id`) REFERENCES `combos` (`id`),
  CONSTRAINT `booking_combos_chk_1` CHECK ((`quantity` > 0)),
  CONSTRAINT `booking_combos_chk_2` CHECK ((`unit_price` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `booking_combos`
--

LOCK TABLES `booking_combos` WRITE;
/*!40000 ALTER TABLE `booking_combos` DISABLE KEYS */;
INSERT INTO `booking_combos` VALUES (1,1,1,1,79000),(2,3,2,2,99000);
/*!40000 ALTER TABLE `booking_combos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `bookings`
--

DROP TABLE IF EXISTS `bookings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bookings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `booking_code` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` int NOT NULL,
  `showtime_id` int NOT NULL,
  `status` enum('Chờ thanh toán','Đã thanh toán','Đã hủy','Hết hạn') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Chờ thanh toán',
  `total_amount` decimal(12,0) NOT NULL,
  `discount_amount` decimal(12,0) NOT NULL DEFAULT '0',
  `promotion_id` int DEFAULT NULL,
  `hold_until` datetime NOT NULL,
  `cancel_reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `booking_code` (`booking_code`),
  KEY `promotion_id` (`promotion_id`),
  KEY `idx_bookings_user` (`user_id`,`created_at`),
  KEY `idx_bookings_showtime` (`showtime_id`,`status`),
  CONSTRAINT `bookings_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `bookings_ibfk_2` FOREIGN KEY (`showtime_id`) REFERENCES `showtimes` (`id`),
  CONSTRAINT `bookings_ibfk_3` FOREIGN KEY (`promotion_id`) REFERENCES `promotions` (`id`),
  CONSTRAINT `bookings_chk_1` CHECK ((`total_amount` >= 0)),
  CONSTRAINT `bookings_chk_2` CHECK ((`discount_amount` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bookings`
--

LOCK TABLES `bookings` WRITE;
/*!40000 ALTER TABLE `bookings` DISABLE KEYS */;
INSERT INTO `bookings` VALUES (1,'BK2610200001',4,1,'Đã thanh toán',259000,0,NULL,'2026-10-20 10:10:00',NULL,'2026-10-20 10:00:00','2026-10-30 15:09:27'),(2,'BK2610200002',5,2,'Đã thanh toán',280000,28000,1,'2026-10-20 14:10:00',NULL,'2026-10-20 14:00:00','2026-10-30 15:09:27'),(3,'BK2610280003',4,3,'Đã thanh toán',378000,0,NULL,'2026-10-28 09:10:00',NULL,'2026-10-28 09:00:00','2026-10-30 15:09:27'),(4,'BK2610280004',6,4,'Đã hủy',180000,20000,2,'2026-10-28 11:10:00','Thay đổi kế hoạch cá nhân','2026-10-28 11:00:00','2026-10-30 15:09:27'),(5,'BK2610300005',7,5,'Chờ thanh toán',280000,0,NULL,'2026-11-01 00:00:00',NULL,'2026-10-30 08:00:00','2026-10-30 15:09:27'),(6,'BK2610290006',7,5,'Hết hạn',220000,0,NULL,'2026-10-29 10:10:00',NULL,'2026-10-29 10:00:00','2026-10-30 15:09:27'),(7,'BK2610290007',8,6,'Đã hủy',250000,0,NULL,'2026-10-29 15:10:00','Bận việc đột xuất','2026-10-29 15:00:00','2026-10-30 15:09:27'),(8,'BK2610210008',8,1,'Đã thanh toán',180000,0,NULL,'2026-10-21 18:10:00',NULL,'2026-10-21 18:00:00','2026-10-30 15:09:27'),(9,'BK2610210009',5,1,'Đã thanh toán',240000,0,NULL,'2026-10-21 19:10:00',NULL,'2026-10-21 19:00:00','2026-10-30 15:09:27'),(10,'BK2610220010',6,2,'Đã thanh toán',220000,0,NULL,'2026-10-22 08:10:00',NULL,'2026-10-22 08:00:00','2026-10-30 15:09:27');
/*!40000 ALTER TABLE `bookings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cinemas`
--

DROP TABLE IF EXISTS `cinemas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cinemas` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `address` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('Hoạt động','Ngừng hoạt động') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Hoạt động',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cinemas`
--

LOCK TABLES `cinemas` WRITE;
/*!40000 ALTER TABLE `cinemas` DISABLE KEYS */;
INSERT INTO `cinemas` VALUES (1,'Cinema Hà Nội - Cầu Giấy','98 Cầu Giấy, Hà Nội','0241234567','Hoạt động','2026-01-01 08:00:00'),(2,'Cinema Hà Nội - Hà Đông','12 Quang Trung, Hà Đông, Hà Nội','0247654321','Hoạt động','2026-01-01 08:10:00');
/*!40000 ALTER TABLE `cinemas` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `combos`
--

DROP TABLE IF EXISTS `combos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `combos` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `components` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `price` decimal(12,0) NOT NULL,
  `image_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('Đang bán','Ngừng bán') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Đang bán',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `combos_chk_1` CHECK ((`price` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `combos`
--

LOCK TABLES `combos` WRITE;
/*!40000 ALTER TABLE `combos` DISABLE KEYS */;
INSERT INTO `combos` VALUES (1,'Combo 1 người','1 bắp vừa + 1 nước ngọt',79000,'/combos/combo1.jpg','Đang bán','2026-01-02 09:00:00'),(2,'Combo 2 người','1 bắp lớn + 2 nước ngọt',99000,'/combos/combo2.jpg','Đang bán','2026-01-02 09:05:00'),(3,'Combo Gia đình','2 bắp lớn + 4 nước ngọt',189000,'/combos/combo3.jpg','Đang bán','2026-01-02 09:10:00'),(4,'Combo Mùa Hè','1 bắp + 1 kem',69000,'/combos/combo4.jpg','Ngừng bán','2026-05-20 09:00:00');
/*!40000 ALTER TABLE `combos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `incidents`
--

DROP TABLE IF EXISTS `incidents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `incidents` (
  `id` int NOT NULL AUTO_INCREMENT,
  `booking_id` int NOT NULL,
  `type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `action` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('Chờ xử lý','Đã xử lý') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Chờ xử lý',
  `escalated_to_admin` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `booking_id` (`booking_id`),
  CONSTRAINT `incidents_ibfk_1` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `incidents`
--

LOCK TABLES `incidents` WRITE;
/*!40000 ALTER TABLE `incidents` DISABLE KEYS */;
INSERT INTO `incidents` VALUES (1,2,'Không nhận được vé','Khách thanh toán thành công nhưng không nhận được email vé.','Cấp lại vé','Đã xử lý',0,'2026-10-26 19:20:00','2026-10-26 19:25:00'),(2,8,'Bị trừ tiền nhưng không có vé','Khách bị trừ tiền, hệ thống hiển thị đơn chưa có vé.','Hoàn tiền','Chờ xử lý',1,'2026-10-25 18:30:00',NULL);
/*!40000 ALTER TABLE `incidents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `movies`
--

DROP TABLE IF EXISTS `movies`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `movies` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `genre` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `language` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `duration_minutes` int NOT NULL,
  `release_date` date NOT NULL,
  `director` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actors` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `age_rating` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'P',
  `poster_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `trailer_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('Sắp chiếu','Đang chiếu','Ngừng chiếu') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Sắp chiếu',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `title` (`title`,`release_date`),
  CONSTRAINT `movies_chk_1` CHECK ((`duration_minutes` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `movies`
--

LOCK TABLES `movies` WRITE;
/*!40000 ALTER TABLE `movies` DISABLE KEYS */;
INSERT INTO `movies` VALUES (1,'Godzilla Trừ Không','Hành động, khoa học viễn tưởng','Tiếng Nhật - Phụ đề Việt',135,'2026-11-06','Takashi Yamazaki','Ryunosuke Kamiki, Minami Hamabe, Min Tanaka','Phi hành đoàn tìm kiếm nơi ở mới cho nhân loại.','T16','/assets/godzilla-tru-khong.jpg','https://youtu.be/demo1','Đang chiếu','2026-09-20 09:00:00'),(2,'Chàng Mèo Mang Mũ','Hoạt hình, phiêu lưu','Tiếng Việt lồng tiếng',90,'2026-11-06','Alessandro Carloni, Erica Rivinoja','Lồng tiếng: Bill Hader, Xochitl Gomez, Matt Berry','Câu chuyện thanh xuân của nhóm bạn thân.','P','/assets/chang-meo-mang-mu.jpg','https://youtu.be/demo2','Đang chiếu','2026-09-22 09:00:00'),(3,'Bò Sữa Bay','Hài, tâm lý','Tiếng Việt',110,'2026-11-06','Nguyễn Phạm Thành Đạt','Nguyễn Hùng, Võ Điền Gia Huy, Ngọc Xuân, Tiểu Vy','Biệt đội đặc nhiệm truy lùng tổ chức tội phạm.','T13','/assets/bo-sua-bay.jpg','https://youtu.be/demo3','Đang chiếu','2026-10-01 09:00:00'),(4,'Người Được Chọn','Tâm lý','Tiếng Việt',110,'2026-11-06','Mai Thế Hiệp, Tạ Nguyên Hiệp','Hoài Linh, Hạnh Thúy, Văn Báu, Phương Thanh','Chú rồng nhỏ bảo vệ đại dương.','T16','/assets/nguoi-duoc-chon.jpg','https://youtu.be/demo4','Đang chiếu','2026-10-05 09:00:00'),(5,'Ngày Con Còn Mẹ','Tâm lý, gia đình','Tiếng Việt',115,'2026-11-11','Vũ Ngọc Đãng','Hồng Đào, Phương Anh Đào, Ma Ran Đô, Nguyên Thảo, Huy Anh','Bí ẩn trong căn nhà cũ ven sông.','T13','/assets/ngay-con-con-me.jpg','https://youtu.be/demo5','Đang chiếu','2026-10-15 09:00:00'),(6,'Ebenezer: Phép Màu Đêm Giáng Sinh','Giả tưởng','Tiếng Anh - Phụ đề Việt',110,'2026-11-13','Ti West','Johnny Depp','Hành trình tìm lại bản nhạc của người cha.','T13','/assets/ebenezer.jpg','https://youtu.be/demo6','Đang chiếu','2026-05-10 09:00:00'),(7,'Thám Tử Siêu Mông: Ngôi Sao Và Mặt Trăng','Hoạt hình, hài','Tiếng Việt lồng tiếng',90,'2026-11-13','Shibata Hiroki','Lồng tiếng: đang cập nhật','Câu chuyện về hành trình trở về quê hương và tìm lại những giá trị gia đình.','P','/assets/tham-tu-sieu-mong.jpg',NULL,'Đang chiếu','2026-12-01 09:00:00'),(8,'Trại Giam Hạnh Phúc','Hài, tâm lý','Tiếng Việt',110,'2026-11-20','Trung Lùn','Tuấn Trần, Ma Ran Đô, Lương Thế Thành, Sally Hồng Anh','Một nhóm nhà khoa học khám phá thành phố bí ẩn nằm giữa những tầng mây.','T13','/assets/trai-giam-hanh-phuc.jpg',NULL,'Đang chiếu','2026-12-01 09:05:00'),(9,'Đấu Trường Sinh Tử: Bình Minh Ngày Chiêu Quân','Hành động, phiêu lưu','Tiếng Anh - Phụ đề Việt',140,'2026-11-20','Francis Lawrence','Joseph Zada, Whitney Peak, Mckenna Grace, Jesse Plemons','Nhóm bạn trẻ bước vào hành trình khám phá khu rừng chứa đựng nhiều bí mật.','T16','/assets/dau-truong-sinh-tu.jpg',NULL,'Đang chiếu','2026-12-01 09:10:00'),(10,'Mẹ Mìn: Giao Kèo Với Quỷ','Kinh dị, bí ẩn','Tiếng Việt',105,'2026-12-04','Jack Carry On','Minh Hằng, Nhật Kim Anh, Rima Thanh Vy, Khương Lê','Cuộc phiêu lưu của những người bạn nhỏ trên hành trình tìm kiếm nguồn ánh sáng.','T18','/assets/me-min.jpg',NULL,'Đang chiếu','2026-12-01 09:15:00'),(11,'Con Mắt Thứ Ba','Kinh dị','Tiếng Việt',100,'2026-12-04','Đang cập nhật','Quang Tuấn','Một nhóm nhà thám hiểm đặt chân đến vùng đất băng giá bí ẩn và phát hiện nền văn minh đã biến mất hàng nghìn năm.','T18','/assets/con-mat-thu-ba.jpg','https://youtu.be/demo11','Đang chiếu','2026-12-01 09:20:00'),(12,'Avengers: Ngày Tận Thế','Hành động, siêu anh hùng','Tiếng Anh - Phụ đề Việt',150,'2026-12-18','Anthony Russo, Joe Russo','Robert Downey Jr., Chris Hemsworth','Một gia đình chuyển đến căn nhà cổ ở vùng ngoại ô và dần phát hiện những hiện tượng kỳ lạ liên quan đến lời nguyền nhiều năm trước.','T13','/assets/avengers-ngay-tan-the.jpg','https://youtu.be/demo12','Sắp chiếu','2026-12-01 09:25:00'),(13,'Dune: Hành Tinh Cát - Phần Ba','Khoa học viễn tưởng','Tiếng Anh - Phụ đề Việt',165,'2026-12-18','Denis Villeneuve','Timothée Chalamet, Zendaya','Trên chuyến tàu trở về quê nhà, những người trẻ tình cờ gặp lại nhau và cùng nhìn lại những ký ức đẹp của tuổi thanh xuân.','T13','/assets/dune-phan-ba.jpg','https://youtu.be/demo13','Sắp chiếu','2026-12-01 09:30:00'),(14,'Huyết Thống','Kinh dị','Tiếng Việt',100,'2026-12-25','Đinh Đức Thiện','Quang Tuấn','Một cậu bé cùng những người bạn robot dũng cảm hợp sức bảo vệ thành phố trước mối đe dọa từ trí tuệ nhân tạo ngoài tầm kiểm soát.','T18','/assets/huyet-thong.jpg','https://youtu.be/demo14','Sắp chiếu','2026-12-01 09:35:00'),(15,'Người Mẹ Xấu','Tâm lý, gia đình','Tiếng Việt',110,'2026-12-31','Hoàng Tuấn Cường','Steven Nguyễn','Một tay đua chuyên nghiệp bị cuốn vào cuộc truy đuổi nguy hiểm và phải chiến đấu để bảo vệ gia đình cùng sự thật mà anh đang nắm giữ.','T16','/assets/nguoi-me-xau.jpg','https://youtu.be/demo15','Sắp chiếu','2026-12-01 09:40:00');
/*!40000 ALTER TABLE `movies` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `recipient_id` int NOT NULL,
  `type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `channel` enum('email','SMS','push') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `content` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Đã gửi','Thất bại') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `log_message` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `sent_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `recipient_id` (`recipient_id`),
  CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`recipient_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
INSERT INTO `notifications` VALUES (1,4,'Xác nhận đăng ký','email','Chào Phạm Minh Anh, tài khoản của bạn đã được tạo thành công.','Đã gửi',NULL,'2026-02-01 10:00:05','2026-02-01 10:00:07'),(2,4,'Vé điện tử','email','Vé xem phim Hành Tinh Cuối Cùng - mã đơn BK2610200001.','Đã gửi',NULL,'2026-10-20 10:03:10','2026-10-20 10:03:12'),(3,6,'Kết quả hủy vé','email','Đơn BK2610280004 đã hủy, 160.000đ đã được hoàn về ví.','Đã gửi',NULL,'2026-10-29 09:02:05','2026-10-29 09:02:07'),(4,8,'Kết quả hủy vé','push','Đơn BK2610290007 đã hủy. Yêu cầu hoàn tiền 250.000đ đang chờ xử lý.','Đã gửi',NULL,'2026-10-29 16:00:05','2026-10-29 16:00:06'),(5,5,'Kết quả xử lý sự cố','SMS','Vé của đơn BK2610200002 đã được cấp lại, vui lòng kiểm tra tài khoản.','Đã gửi',NULL,'2026-10-26 19:25:05','2026-10-26 19:25:06'),(6,7,'Khuyến mãi','email','Nhập mã GIAM10 giảm 10% cho đơn từ 100.000đ.','Thất bại','Địa chỉ không hợp lệ','2026-10-30 08:30:00',NULL),(7,9,'Khuyến mãi','SMS','Nhập mã GIAM20K giảm 20.000đ cho đơn từ 150.000đ.','Đã gửi',NULL,'2026-10-15 09:00:05','2026-10-15 09:00:06');
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `booking_id` int NOT NULL,
  `amount` decimal(12,0) NOT NULL,
  `method` enum('Ví điện tử','Thẻ ngân hàng','QR') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Đang xử lý','Thành công','Thất bại') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Đang xử lý',
  `txn_ref` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `gateway_txn_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `paid_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `txn_ref` (`txn_ref`),
  KEY `idx_payments_booking` (`booking_id`),
  KEY `idx_payments_gateway` (`gateway_txn_id`),
  CONSTRAINT `payments_ibfk_1` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`),
  CONSTRAINT `payments_chk_1` CHECK ((`amount` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payments`
--

LOCK TABLES `payments` WRITE;
/*!40000 ALTER TABLE `payments` DISABLE KEYS */;
INSERT INTO `payments` VALUES (1,1,259000,'Ví điện tử','Thành công','TXN20261020001','GW9001001','2026-10-20 10:03:00','2026-10-20 10:02:00'),(2,2,252000,'Thẻ ngân hàng','Thành công','TXN20261020002','GW9001002','2026-10-20 14:04:00','2026-10-20 14:03:00'),(3,3,378000,'QR','Thành công','TXN20261028003','GW9001003','2026-10-28 09:05:00','2026-10-28 09:04:00'),(4,4,160000,'Ví điện tử','Thành công','TXN20261028004','GW9001004','2026-10-28 11:03:00','2026-10-28 11:02:00'),(5,6,220000,'Thẻ ngân hàng','Thất bại','TXN20261029006',NULL,NULL,'2026-10-29 10:05:00'),(6,7,250000,'QR','Thành công','TXN20261029007','GW9001007','2026-10-29 15:04:00','2026-10-29 15:03:00'),(7,8,180000,'Ví điện tử','Thành công','TXN20261021008','GW9001008','2026-10-21 18:03:00','2026-10-21 18:02:00'),(8,9,240000,'Thẻ ngân hàng','Thành công','TXN20261021009','GW9001009','2026-10-21 19:04:00','2026-10-21 19:03:00'),(9,10,220000,'QR','Thành công','TXN20261022010','GW9001010','2026-10-22 08:03:00','2026-10-22 08:02:00');
/*!40000 ALTER TABLE `payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `promotion_usages`
--

DROP TABLE IF EXISTS `promotion_usages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `promotion_usages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `promotion_id` int NOT NULL,
  `user_id` int NOT NULL,
  `booking_id` int NOT NULL,
  `used_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `promotion_id` (`promotion_id`,`booking_id`),
  KEY `user_id` (`user_id`),
  KEY `booking_id` (`booking_id`),
  CONSTRAINT `promotion_usages_ibfk_1` FOREIGN KEY (`promotion_id`) REFERENCES `promotions` (`id`),
  CONSTRAINT `promotion_usages_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `promotion_usages_ibfk_3` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `promotion_usages`
--

LOCK TABLES `promotion_usages` WRITE;
/*!40000 ALTER TABLE `promotion_usages` DISABLE KEYS */;
INSERT INTO `promotion_usages` VALUES (1,1,5,2,'2026-10-20 14:03:00'),(2,2,6,4,'2026-10-28 11:02:00');
/*!40000 ALTER TABLE `promotion_usages` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `promotions`
--

DROP TABLE IF EXISTS `promotions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `promotions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `discount_type` enum('Phần trăm','Số tiền') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `discount_value` decimal(12,2) NOT NULL,
  `min_order_amount` decimal(12,0) NOT NULL DEFAULT '0',
  `start_date` datetime NOT NULL,
  `end_date` datetime NOT NULL,
  `max_uses` int DEFAULT NULL,
  `used_count` int NOT NULL DEFAULT '0',
  `target_audience` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Tất cả khách hàng',
  `status` enum('Hoạt động','Ngừng') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Hoạt động',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  CONSTRAINT `chk_promotions_dates` CHECK ((`end_date` > `start_date`)),
  CONSTRAINT `promotions_chk_1` CHECK ((`discount_value` > 0)),
  CONSTRAINT `promotions_chk_2` CHECK ((`used_count` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `promotions`
--

LOCK TABLES `promotions` WRITE;
/*!40000 ALTER TABLE `promotions` DISABLE KEYS */;
INSERT INTO `promotions` VALUES (1,'GIAM10','Phần trăm',10.00,100000,'2026-10-01 00:00:00','2026-12-31 23:59:59',100,1,'Tất cả khách hàng','Hoạt động','2026-09-25 09:00:00'),(2,'GIAM20K','Số tiền',20000.00,150000,'2026-10-15 00:00:00','2026-11-30 23:59:59',50,1,'Tất cả khách hàng','Ngừng','2026-10-10 09:00:00'),(3,'HE2026','Phần trăm',15.00,0,'2026-06-01 00:00:00','2026-08-31 23:59:59',200,0,'Tất cả khách hàng','Ngừng','2026-05-20 09:00:00'),(4,'TET2027','Phần trăm',15.00,150000,'2026-12-01 00:00:00','2027-01-31 23:59:59',300,0,'Tất cả khách hàng','Hoạt động','2026-11-25 09:00:00'),(5,'DEC20K','Số tiền',20000.00,120000,'2026-12-01 00:00:00','2026-12-31 23:59:59',200,0,'Tất cả khách hàng','Hoạt động','2026-11-25 09:00:00'),(6,'HAPPY30','Phần trăm',30.00,200000,'2026-12-15 00:00:00','2027-01-15 23:59:59',100,0,'Tất cả khách hàng','Hoạt động','2026-11-25 09:00:00');
/*!40000 ALTER TABLE `promotions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `refunds`
--

DROP TABLE IF EXISTS `refunds`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `refunds` (
  `id` int NOT NULL AUTO_INCREMENT,
  `payment_id` int NOT NULL,
  `amount` decimal(12,0) NOT NULL,
  `reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Chờ xử lý','Đã hoàn tiền') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Chờ xử lý',
  `refund_txn_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `refunded_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `payment_id` (`payment_id`),
  CONSTRAINT `refunds_ibfk_1` FOREIGN KEY (`payment_id`) REFERENCES `payments` (`id`),
  CONSTRAINT `refunds_chk_1` CHECK ((`amount` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `refunds`
--

LOCK TABLES `refunds` WRITE;
/*!40000 ALTER TABLE `refunds` DISABLE KEYS */;
INSERT INTO `refunds` VALUES (1,4,160000,'Khách hủy vé trước giờ chiếu','Đã hoàn tiền','RF9002001','2026-10-29 09:00:00','2026-10-29 09:02:00'),(2,6,250000,'Khách hủy vé trước giờ chiếu','Chờ xử lý',NULL,'2026-10-29 16:00:00',NULL);
/*!40000 ALTER TABLE `refunds` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `reviews`
--

DROP TABLE IF EXISTS `reviews`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `reviews` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `movie_id` int NOT NULL,
  `stars` tinyint NOT NULL,
  `comment` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `status` enum('Chờ duyệt','Đã duyệt','Từ chối','Ẩn') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Chờ duyệt',
  `reject_reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_id` (`user_id`,`movie_id`),
  KEY `movie_id` (`movie_id`),
  CONSTRAINT `reviews_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `reviews_ibfk_2` FOREIGN KEY (`movie_id`) REFERENCES `movies` (`id`),
  CONSTRAINT `reviews_chk_1` CHECK ((`stars` between 1 and 5))
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `reviews`
--

LOCK TABLES `reviews` WRITE;
/*!40000 ALTER TABLE `reviews` DISABLE KEYS */;
INSERT INTO `reviews` VALUES (1,4,1,5,'Hình ảnh đẹp, cốt truyện cuốn hút.','Đã duyệt',NULL,'2026-10-26 10:00:00','2026-10-30 15:09:27'),(2,5,2,4,'Phim nhẹ nhàng, diễn viên diễn tốt.','Đã duyệt',NULL,'2026-10-27 09:00:00','2026-10-30 15:09:27'),(3,8,1,2,'Nhịp phim hơi chậm ở nửa sau.','Chờ duyệt',NULL,'2026-10-29 21:00:00','2026-10-30 15:09:27'),(4,5,1,1,'Phim dở tệ, nội dung không phù hợp.','Từ chối','Nội dung chứa từ ngữ không phù hợp','2026-10-26 12:00:00','2026-10-30 15:09:27'),(5,6,2,3,'Bình thường, không có gì đặc biệt.','Ẩn',NULL,'2026-10-27 15:00:00','2026-10-30 15:09:27');
/*!40000 ALTER TABLE `reviews` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `rooms`
--

DROP TABLE IF EXISTS `rooms`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `rooms` (
  `id` int NOT NULL AUTO_INCREMENT,
  `cinema_id` int NOT NULL,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `room_type` enum('2D','3D','IMAX') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '2D',
  PRIMARY KEY (`id`),
  UNIQUE KEY `cinema_id` (`cinema_id`,`name`),
  CONSTRAINT `rooms_ibfk_1` FOREIGN KEY (`cinema_id`) REFERENCES `cinemas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `rooms`
--

LOCK TABLES `rooms` WRITE;
/*!40000 ALTER TABLE `rooms` DISABLE KEYS */;
INSERT INTO `rooms` VALUES (1,1,'Phòng 1','2D'),(2,1,'Phòng 2','3D'),(3,2,'Phòng 1','2D'),(4,2,'Phòng IMAX','IMAX');
/*!40000 ALTER TABLE `rooms` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `seats`
--

DROP TABLE IF EXISTS `seats`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `seats` (
  `id` int NOT NULL AUTO_INCREMENT,
  `room_id` int NOT NULL,
  `row_label` varchar(2) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `seat_number` tinyint NOT NULL,
  `seat_type` enum('Thường','VIP','Đôi') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Thường',
  `is_blocked` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `room_id` (`room_id`,`row_label`,`seat_number`),
  CONSTRAINT `seats_ibfk_1` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE CASCADE,
  CONSTRAINT `seats_chk_1` CHECK ((`seat_number` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=287 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `seats`
--

LOCK TABLES `seats` WRITE;
/*!40000 ALTER TABLE `seats` DISABLE KEYS */;
INSERT INTO `seats` VALUES (1,1,'A',1,'Thường',0),(2,1,'A',2,'Thường',0),(3,1,'A',3,'Thường',0),(4,1,'A',4,'Thường',0),(5,1,'A',5,'Thường',0),(6,1,'A',6,'Thường',0),(7,1,'A',7,'Thường',0),(8,1,'A',8,'Thường',0),(9,1,'B',1,'Thường',0),(10,1,'B',2,'Thường',0),(11,1,'B',3,'Thường',0),(12,1,'B',4,'Thường',0),(13,1,'B',5,'Thường',0),(14,1,'B',6,'Thường',0),(15,1,'B',7,'Thường',0),(16,1,'B',8,'Thường',0),(17,1,'C',1,'Thường',0),(18,1,'C',2,'Thường',0),(19,1,'C',3,'Thường',0),(20,1,'C',4,'Thường',0),(21,1,'C',5,'Thường',0),(22,1,'C',6,'Thường',0),(23,1,'C',7,'Thường',0),(24,1,'C',8,'Thường',0),(25,1,'D',1,'VIP',0),(26,1,'D',2,'VIP',0),(27,1,'D',3,'VIP',0),(28,1,'D',4,'VIP',0),(29,1,'D',5,'VIP',0),(30,1,'D',6,'VIP',0),(31,1,'D',7,'VIP',0),(32,1,'D',8,'VIP',0),(33,1,'E',1,'VIP',0),(34,1,'E',2,'VIP',0),(35,1,'E',3,'VIP',0),(36,1,'E',4,'VIP',0),(37,1,'E',5,'VIP',0),(38,1,'E',6,'VIP',0),(39,1,'E',7,'VIP',0),(40,1,'E',8,'VIP',1),(41,2,'A',1,'Thường',0),(42,2,'A',2,'Thường',0),(43,2,'A',3,'Thường',0),(44,2,'A',4,'Thường',0),(45,2,'A',5,'Thường',0),(46,2,'A',6,'Thường',0),(47,2,'A',7,'Thường',0),(48,2,'A',8,'Thường',0),(49,2,'B',1,'Thường',0),(50,2,'B',2,'Thường',0),(51,2,'B',3,'Thường',0),(52,2,'B',4,'Thường',0),(53,2,'B',5,'Thường',0),(54,2,'B',6,'Thường',0),(55,2,'B',7,'Thường',0),(56,2,'B',8,'Thường',0),(57,2,'C',1,'Thường',0),(58,2,'C',2,'Thường',0),(59,2,'C',3,'Thường',0),(60,2,'C',4,'Thường',0),(61,2,'C',5,'Thường',0),(62,2,'C',6,'Thường',0),(63,2,'C',7,'Thường',0),(64,2,'C',8,'Thường',0),(65,2,'D',1,'VIP',0),(66,2,'D',2,'VIP',0),(67,2,'D',3,'VIP',0),(68,2,'D',4,'VIP',0),(69,2,'D',5,'VIP',0),(70,2,'D',6,'VIP',0),(71,2,'D',7,'VIP',0),(72,2,'D',8,'VIP',0),(73,2,'E',1,'VIP',0),(74,2,'E',2,'VIP',0),(75,2,'E',3,'VIP',0),(76,2,'E',4,'VIP',0),(77,2,'E',5,'VIP',0),(78,2,'E',6,'VIP',0),(79,2,'E',7,'VIP',0),(80,2,'E',8,'VIP',0),(81,3,'A',1,'Thường',0),(82,3,'A',2,'Thường',0),(83,3,'A',3,'Thường',0),(84,3,'A',4,'Thường',0),(85,3,'A',5,'Thường',0),(86,3,'A',6,'Thường',0),(87,3,'A',7,'Thường',0),(88,3,'A',8,'Thường',0),(89,3,'B',1,'Thường',0),(90,3,'B',2,'Thường',0),(91,3,'B',3,'Thường',0),(92,3,'B',4,'Thường',0),(93,3,'B',5,'Thường',0),(94,3,'B',6,'Thường',0),(95,3,'B',7,'Thường',0),(96,3,'B',8,'Thường',0),(97,3,'C',1,'Thường',0),(98,3,'C',2,'Thường',0),(99,3,'C',3,'Thường',0),(100,3,'C',4,'Thường',0),(101,3,'C',5,'Thường',0),(102,3,'C',6,'Thường',0),(103,3,'C',7,'Thường',0),(104,3,'C',8,'Thường',0),(105,3,'D',1,'VIP',0),(106,3,'D',2,'VIP',0),(107,3,'D',3,'VIP',0),(108,3,'D',4,'VIP',0),(109,3,'D',5,'VIP',0),(110,3,'D',6,'VIP',0),(111,3,'D',7,'VIP',0),(112,3,'D',8,'VIP',0),(113,3,'E',1,'VIP',0),(114,3,'E',2,'VIP',0),(115,3,'E',3,'VIP',0),(116,3,'E',4,'VIP',0),(117,3,'E',5,'VIP',0),(118,3,'E',6,'VIP',0),(119,3,'E',7,'VIP',0),(120,3,'E',8,'VIP',0),(121,4,'A',1,'Thường',0),(122,4,'A',2,'Thường',0),(123,4,'A',3,'Thường',0),(124,4,'A',4,'Thường',0),(125,4,'A',5,'Thường',0),(126,4,'A',6,'Thường',0),(127,4,'A',7,'Thường',0),(128,4,'A',8,'Thường',0),(129,4,'B',1,'Thường',0),(130,4,'B',2,'Thường',0),(131,4,'B',3,'Thường',0),(132,4,'B',4,'Thường',0),(133,4,'B',5,'Thường',0),(134,4,'B',6,'Thường',0),(135,4,'B',7,'Thường',0),(136,4,'B',8,'Thường',0),(137,4,'C',1,'Thường',0),(138,4,'C',2,'Thường',0),(139,4,'C',3,'Thường',0),(140,4,'C',4,'Thường',0),(141,4,'C',5,'Thường',0),(142,4,'C',6,'Thường',0),(143,4,'C',7,'Thường',0),(144,4,'C',8,'Thường',0),(145,4,'D',1,'VIP',0),(146,4,'D',2,'VIP',0),(147,4,'D',3,'VIP',0),(148,4,'D',4,'VIP',0),(149,4,'D',5,'VIP',0),(150,4,'D',6,'VIP',0),(151,4,'D',7,'VIP',0),(152,4,'D',8,'VIP',0),(153,4,'E',1,'VIP',0),(154,4,'E',2,'VIP',0),(155,4,'E',3,'VIP',0),(156,4,'E',4,'VIP',0),(157,4,'E',5,'VIP',0),(158,4,'E',6,'VIP',0),(159,4,'E',7,'VIP',0),(160,4,'E',8,'VIP',0),(256,1,'F',1,'Đôi',0),(257,1,'F',2,'Đôi',0),(258,1,'F',3,'Đôi',0),(259,1,'F',4,'Đôi',0),(260,2,'F',1,'Đôi',0),(261,2,'F',2,'Đôi',0),(262,2,'F',3,'Đôi',0),(263,2,'F',4,'Đôi',0),(264,3,'F',1,'Đôi',0),(265,3,'F',2,'Đôi',0),(266,3,'F',3,'Đôi',0),(267,3,'F',4,'Đôi',0),(268,4,'F',1,'Đôi',0),(269,4,'F',2,'Đôi',0),(270,4,'F',3,'Đôi',0),(271,4,'F',4,'Đôi',0);
/*!40000 ALTER TABLE `seats` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `showtime_seats`
--

DROP TABLE IF EXISTS `showtime_seats`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `showtime_seats` (
  `showtime_id` int NOT NULL,
  `seat_id` int NOT NULL,
  `status` enum('Trống','Đang giữ','Đã bán') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Trống',
  `held_until` datetime DEFAULT NULL,
  `booking_id` int DEFAULT NULL,
  PRIMARY KEY (`showtime_id`,`seat_id`),
  KEY `seat_id` (`seat_id`),
  KEY `idx_showtime_seats_booking` (`booking_id`),
  CONSTRAINT `showtime_seats_ibfk_1` FOREIGN KEY (`showtime_id`) REFERENCES `showtimes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `showtime_seats_ibfk_2` FOREIGN KEY (`seat_id`) REFERENCES `seats` (`id`) ON DELETE CASCADE,
  CONSTRAINT `showtime_seats_ibfk_3` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `showtime_seats`
--

LOCK TABLES `showtime_seats` WRITE;
/*!40000 ALTER TABLE `showtime_seats` DISABLE KEYS */;
INSERT INTO `showtime_seats` VALUES (1,1,'Trống',NULL,NULL),(1,2,'Trống',NULL,NULL),(1,3,'Trống',NULL,NULL),(1,4,'Trống',NULL,NULL),(1,5,'Trống',NULL,NULL),(1,6,'Trống',NULL,NULL),(1,7,'Trống',NULL,NULL),(1,8,'Trống',NULL,NULL),(1,9,'Trống',NULL,NULL),(1,10,'Đã bán',NULL,8),(1,11,'Đã bán',NULL,8),(1,12,'Trống',NULL,NULL),(1,13,'Trống',NULL,NULL),(1,14,'Trống',NULL,NULL),(1,15,'Trống',NULL,NULL),(1,16,'Trống',NULL,NULL),(1,17,'Trống',NULL,NULL),(1,18,'Trống',NULL,NULL),(1,19,'Trống',NULL,NULL),(1,20,'Đã bán',NULL,1),(1,21,'Đã bán',NULL,1),(1,22,'Trống',NULL,NULL),(1,23,'Trống',NULL,NULL),(1,24,'Trống',NULL,NULL),(1,25,'Đã bán',NULL,9),(1,26,'Đã bán',NULL,9),(1,27,'Trống',NULL,NULL),(1,28,'Trống',NULL,NULL),(1,29,'Trống',NULL,NULL),(1,30,'Trống',NULL,NULL),(1,31,'Trống',NULL,NULL),(1,32,'Trống',NULL,NULL),(1,33,'Trống',NULL,NULL),(1,34,'Trống',NULL,NULL),(1,35,'Trống',NULL,NULL),(1,36,'Trống',NULL,NULL),(1,37,'Trống',NULL,NULL),(1,38,'Trống',NULL,NULL),(1,39,'Trống',NULL,NULL),(1,40,'Trống',NULL,NULL),(1,256,'Trống',NULL,NULL),(1,257,'Trống',NULL,NULL),(1,258,'Trống',NULL,NULL),(1,259,'Trống',NULL,NULL),(2,41,'Trống',NULL,NULL),(2,42,'Trống',NULL,NULL),(2,43,'Trống',NULL,NULL),(2,44,'Trống',NULL,NULL),(2,45,'Trống',NULL,NULL),(2,46,'Trống',NULL,NULL),(2,47,'Trống',NULL,NULL),(2,48,'Trống',NULL,NULL),(2,49,'Đã bán',NULL,10),(2,50,'Đã bán',NULL,10),(2,51,'Trống',NULL,NULL),(2,52,'Trống',NULL,NULL),(2,53,'Trống',NULL,NULL),(2,54,'Trống',NULL,NULL),(2,55,'Trống',NULL,NULL),(2,56,'Trống',NULL,NULL),(2,57,'Trống',NULL,NULL),(2,58,'Trống',NULL,NULL),(2,59,'Trống',NULL,NULL),(2,60,'Trống',NULL,NULL),(2,61,'Trống',NULL,NULL),(2,62,'Trống',NULL,NULL),(2,63,'Trống',NULL,NULL),(2,64,'Trống',NULL,NULL),(2,65,'Trống',NULL,NULL),(2,66,'Trống',NULL,NULL),(2,67,'Đã bán',NULL,2),(2,68,'Đã bán',NULL,2),(2,69,'Trống',NULL,NULL),(2,70,'Trống',NULL,NULL),(2,71,'Trống',NULL,NULL),(2,72,'Trống',NULL,NULL),(2,73,'Trống',NULL,NULL),(2,74,'Trống',NULL,NULL),(2,75,'Trống',NULL,NULL),(2,76,'Trống',NULL,NULL),(2,77,'Trống',NULL,NULL),(2,78,'Trống',NULL,NULL),(2,79,'Trống',NULL,NULL),(2,80,'Trống',NULL,NULL),(2,260,'Trống',NULL,NULL),(2,261,'Trống',NULL,NULL),(2,262,'Trống',NULL,NULL),(2,263,'Trống',NULL,NULL),(3,1,'Trống',NULL,NULL),(3,2,'Trống',NULL,NULL),(3,3,'Trống',NULL,NULL),(3,4,'Trống',NULL,NULL),(3,5,'Trống',NULL,NULL),(3,6,'Trống',NULL,NULL),(3,7,'Trống',NULL,NULL),(3,8,'Trống',NULL,NULL),(3,9,'Trống',NULL,NULL),(3,10,'Trống',NULL,NULL),(3,11,'Trống',NULL,NULL),(3,12,'Trống',NULL,NULL),(3,13,'Trống',NULL,NULL),(3,14,'Trống',NULL,NULL),(3,15,'Trống',NULL,NULL),(3,16,'Trống',NULL,NULL),(3,17,'Trống',NULL,NULL),(3,18,'Trống',NULL,NULL),(3,19,'Trống',NULL,NULL),(3,20,'Trống',NULL,NULL),(3,21,'Trống',NULL,NULL),(3,22,'Đã bán',NULL,3),(3,23,'Đã bán',NULL,3),(3,24,'Trống',NULL,NULL),(3,25,'Trống',NULL,NULL),(3,26,'Trống',NULL,NULL),(3,27,'Trống',NULL,NULL),(3,28,'Trống',NULL,NULL),(3,29,'Trống',NULL,NULL),(3,30,'Trống',NULL,NULL),(3,31,'Trống',NULL,NULL),(3,32,'Trống',NULL,NULL),(3,33,'Trống',NULL,NULL),(3,34,'Trống',NULL,NULL),(3,35,'Trống',NULL,NULL),(3,36,'Trống',NULL,NULL),(3,37,'Trống',NULL,NULL),(3,38,'Trống',NULL,NULL),(3,39,'Trống',NULL,NULL),(3,40,'Trống',NULL,NULL),(3,256,'Trống',NULL,NULL),(3,257,'Trống',NULL,NULL),(3,258,'Trống',NULL,NULL),(3,259,'Trống',NULL,NULL),(4,81,'Trống',NULL,NULL),(4,82,'Trống',NULL,NULL),(4,83,'Trống',NULL,NULL),(4,84,'Trống',NULL,NULL),(4,85,'Trống',NULL,NULL),(4,86,'Trống',NULL,NULL),(4,87,'Trống',NULL,NULL),(4,88,'Trống',NULL,NULL),(4,89,'Trống',NULL,NULL),(4,90,'Trống',NULL,NULL),(4,91,'Trống',NULL,NULL),(4,92,'Trống',NULL,NULL),(4,93,'Trống',NULL,NULL),(4,94,'Trống',NULL,NULL),(4,95,'Trống',NULL,NULL),(4,96,'Trống',NULL,NULL),(4,97,'Trống',NULL,NULL),(4,98,'Trống',NULL,NULL),(4,99,'Trống',NULL,NULL),(4,100,'Trống',NULL,NULL),(4,101,'Trống',NULL,NULL),(4,102,'Trống',NULL,NULL),(4,103,'Trống',NULL,NULL),(4,104,'Trống',NULL,NULL),(4,105,'Trống',NULL,NULL),(4,106,'Trống',NULL,NULL),(4,107,'Trống',NULL,NULL),(4,108,'Trống',NULL,NULL),(4,109,'Trống',NULL,NULL),(4,110,'Trống',NULL,NULL),(4,111,'Trống',NULL,NULL),(4,112,'Trống',NULL,NULL),(4,113,'Trống',NULL,NULL),(4,114,'Trống',NULL,NULL),(4,115,'Trống',NULL,NULL),(4,116,'Trống',NULL,NULL),(4,117,'Trống',NULL,NULL),(4,118,'Trống',NULL,NULL),(4,119,'Trống',NULL,NULL),(4,120,'Trống',NULL,NULL),(4,264,'Trống',NULL,NULL),(4,265,'Trống',NULL,NULL),(4,266,'Trống',NULL,NULL),(4,267,'Trống',NULL,NULL),(5,41,'Trống',NULL,NULL),(5,42,'Trống',NULL,NULL),(5,43,'Trống',NULL,NULL),(5,44,'Trống',NULL,NULL),(5,45,'Trống',NULL,NULL),(5,46,'Trống',NULL,NULL),(5,47,'Trống',NULL,NULL),(5,48,'Trống',NULL,NULL),(5,49,'Trống',NULL,NULL),(5,50,'Trống',NULL,NULL),(5,51,'Trống',NULL,NULL),(5,52,'Trống',NULL,NULL),(5,53,'Trống',NULL,NULL),(5,54,'Trống',NULL,NULL),(5,55,'Trống',NULL,NULL),(5,56,'Trống',NULL,NULL),(5,57,'Trống',NULL,NULL),(5,58,'Trống',NULL,NULL),(5,59,'Trống',NULL,NULL),(5,60,'Trống',NULL,NULL),(5,61,'Trống',NULL,NULL),(5,62,'Trống',NULL,NULL),(5,63,'Trống',NULL,NULL),(5,64,'Trống',NULL,NULL),(5,65,'Trống',NULL,NULL),(5,66,'Trống',NULL,NULL),(5,67,'Trống',NULL,NULL),(5,68,'Trống',NULL,NULL),(5,69,'Trống',NULL,NULL),(5,70,'Trống',NULL,NULL),(5,71,'Trống',NULL,NULL),(5,72,'Trống',NULL,NULL),(5,73,'Đang giữ','2026-11-01 00:00:00',5),(5,74,'Đang giữ','2026-11-01 00:00:00',5),(5,75,'Trống',NULL,NULL),(5,76,'Trống',NULL,NULL),(5,77,'Trống',NULL,NULL),(5,78,'Trống',NULL,NULL),(5,79,'Trống',NULL,NULL),(5,80,'Trống',NULL,NULL),(5,260,'Trống',NULL,NULL),(5,261,'Trống',NULL,NULL),(5,262,'Trống',NULL,NULL),(5,263,'Trống',NULL,NULL),(6,121,'Trống',NULL,NULL),(6,122,'Trống',NULL,NULL),(6,123,'Trống',NULL,NULL),(6,124,'Trống',NULL,NULL),(6,125,'Trống',NULL,NULL),(6,126,'Trống',NULL,NULL),(6,127,'Trống',NULL,NULL),(6,128,'Trống',NULL,NULL),(6,129,'Trống',NULL,NULL),(6,130,'Trống',NULL,NULL),(6,131,'Trống',NULL,NULL),(6,132,'Trống',NULL,NULL),(6,133,'Trống',NULL,NULL),(6,134,'Trống',NULL,NULL),(6,135,'Trống',NULL,NULL),(6,136,'Trống',NULL,NULL),(6,137,'Trống',NULL,NULL),(6,138,'Trống',NULL,NULL),(6,139,'Trống',NULL,NULL),(6,140,'Trống',NULL,NULL),(6,141,'Trống',NULL,NULL),(6,142,'Trống',NULL,NULL),(6,143,'Trống',NULL,NULL),(6,144,'Trống',NULL,NULL),(6,145,'Trống',NULL,NULL),(6,146,'Trống',NULL,NULL),(6,147,'Trống',NULL,NULL),(6,148,'Trống',NULL,NULL),(6,149,'Trống',NULL,NULL),(6,150,'Trống',NULL,NULL),(6,151,'Trống',NULL,NULL),(6,152,'Trống',NULL,NULL),(6,153,'Trống',NULL,NULL),(6,154,'Trống',NULL,NULL),(6,155,'Trống',NULL,NULL),(6,156,'Trống',NULL,NULL),(6,157,'Trống',NULL,NULL),(6,158,'Trống',NULL,NULL),(6,159,'Trống',NULL,NULL),(6,160,'Trống',NULL,NULL),(6,268,'Trống',NULL,NULL),(6,269,'Trống',NULL,NULL),(6,270,'Trống',NULL,NULL),(6,271,'Trống',NULL,NULL),(7,81,'Trống',NULL,NULL),(7,82,'Trống',NULL,NULL),(7,83,'Trống',NULL,NULL),(7,84,'Trống',NULL,NULL),(7,85,'Trống',NULL,NULL),(7,86,'Trống',NULL,NULL),(7,87,'Trống',NULL,NULL),(7,88,'Trống',NULL,NULL),(7,89,'Trống',NULL,NULL),(7,90,'Trống',NULL,NULL),(7,91,'Trống',NULL,NULL),(7,92,'Trống',NULL,NULL),(7,93,'Trống',NULL,NULL),(7,94,'Trống',NULL,NULL),(7,95,'Trống',NULL,NULL),(7,96,'Trống',NULL,NULL),(7,97,'Trống',NULL,NULL),(7,98,'Trống',NULL,NULL),(7,99,'Trống',NULL,NULL),(7,100,'Trống',NULL,NULL),(7,101,'Trống',NULL,NULL),(7,102,'Trống',NULL,NULL),(7,103,'Trống',NULL,NULL),(7,104,'Trống',NULL,NULL),(7,105,'Trống',NULL,NULL),(7,106,'Trống',NULL,NULL),(7,107,'Trống',NULL,NULL),(7,108,'Trống',NULL,NULL),(7,109,'Trống',NULL,NULL),(7,110,'Trống',NULL,NULL),(7,111,'Trống',NULL,NULL),(7,112,'Trống',NULL,NULL),(7,113,'Trống',NULL,NULL),(7,114,'Trống',NULL,NULL),(7,115,'Trống',NULL,NULL),(7,116,'Trống',NULL,NULL),(7,117,'Trống',NULL,NULL),(7,118,'Trống',NULL,NULL),(7,119,'Trống',NULL,NULL),(7,120,'Trống',NULL,NULL),(7,264,'Trống',NULL,NULL),(7,265,'Trống',NULL,NULL),(7,266,'Trống',NULL,NULL),(7,267,'Trống',NULL,NULL),(8,1,'Trống',NULL,NULL),(8,2,'Trống',NULL,NULL),(8,3,'Trống',NULL,NULL),(8,4,'Trống',NULL,NULL),(8,5,'Trống',NULL,NULL),(8,6,'Trống',NULL,NULL),(8,7,'Trống',NULL,NULL),(8,8,'Trống',NULL,NULL),(8,9,'Trống',NULL,NULL),(8,10,'Trống',NULL,NULL),(8,11,'Trống',NULL,NULL),(8,12,'Trống',NULL,NULL),(8,13,'Trống',NULL,NULL),(8,14,'Trống',NULL,NULL),(8,15,'Trống',NULL,NULL),(8,16,'Trống',NULL,NULL),(8,17,'Trống',NULL,NULL),(8,18,'Trống',NULL,NULL),(8,19,'Trống',NULL,NULL),(8,20,'Trống',NULL,NULL),(8,21,'Trống',NULL,NULL),(8,22,'Trống',NULL,NULL),(8,23,'Trống',NULL,NULL),(8,24,'Trống',NULL,NULL),(8,25,'Trống',NULL,NULL),(8,26,'Trống',NULL,NULL),(8,27,'Trống',NULL,NULL),(8,28,'Trống',NULL,NULL),(8,29,'Trống',NULL,NULL),(8,30,'Trống',NULL,NULL),(8,31,'Trống',NULL,NULL),(8,32,'Trống',NULL,NULL),(8,33,'Trống',NULL,NULL),(8,34,'Trống',NULL,NULL),(8,35,'Trống',NULL,NULL),(8,36,'Trống',NULL,NULL),(8,37,'Trống',NULL,NULL),(8,38,'Trống',NULL,NULL),(8,39,'Trống',NULL,NULL),(8,256,'Trống',NULL,NULL),(8,257,'Trống',NULL,NULL),(8,258,'Trống',NULL,NULL),(8,259,'Trống',NULL,NULL),(9,81,'Trống',NULL,NULL),(9,82,'Trống',NULL,NULL),(9,83,'Trống',NULL,NULL),(9,84,'Trống',NULL,NULL),(9,85,'Trống',NULL,NULL),(9,86,'Trống',NULL,NULL),(9,87,'Trống',NULL,NULL),(9,88,'Trống',NULL,NULL),(9,89,'Trống',NULL,NULL),(9,90,'Trống',NULL,NULL),(9,91,'Trống',NULL,NULL),(9,92,'Trống',NULL,NULL),(9,93,'Trống',NULL,NULL),(9,94,'Trống',NULL,NULL),(9,95,'Trống',NULL,NULL),(9,96,'Trống',NULL,NULL),(9,97,'Trống',NULL,NULL),(9,98,'Trống',NULL,NULL),(9,99,'Trống',NULL,NULL),(9,100,'Trống',NULL,NULL),(9,101,'Trống',NULL,NULL),(9,102,'Trống',NULL,NULL),(9,103,'Trống',NULL,NULL),(9,104,'Trống',NULL,NULL),(9,105,'Trống',NULL,NULL),(9,106,'Trống',NULL,NULL),(9,107,'Trống',NULL,NULL),(9,108,'Trống',NULL,NULL),(9,109,'Trống',NULL,NULL),(9,110,'Trống',NULL,NULL),(9,111,'Trống',NULL,NULL),(9,112,'Trống',NULL,NULL),(9,113,'Trống',NULL,NULL),(9,114,'Trống',NULL,NULL),(9,115,'Trống',NULL,NULL),(9,116,'Trống',NULL,NULL),(9,117,'Trống',NULL,NULL),(9,118,'Trống',NULL,NULL),(9,119,'Trống',NULL,NULL),(9,120,'Trống',NULL,NULL),(9,264,'Trống',NULL,NULL),(9,265,'Trống',NULL,NULL),(9,266,'Trống',NULL,NULL),(9,267,'Trống',NULL,NULL),(10,41,'Trống',NULL,NULL),(10,42,'Trống',NULL,NULL),(10,43,'Trống',NULL,NULL),(10,44,'Trống',NULL,NULL),(10,45,'Trống',NULL,NULL),(10,46,'Trống',NULL,NULL),(10,47,'Trống',NULL,NULL),(10,48,'Trống',NULL,NULL),(10,49,'Trống',NULL,NULL),(10,50,'Trống',NULL,NULL),(10,51,'Trống',NULL,NULL),(10,52,'Trống',NULL,NULL),(10,53,'Trống',NULL,NULL),(10,54,'Trống',NULL,NULL),(10,55,'Trống',NULL,NULL),(10,56,'Trống',NULL,NULL),(10,57,'Trống',NULL,NULL),(10,58,'Trống',NULL,NULL),(10,59,'Trống',NULL,NULL),(10,60,'Trống',NULL,NULL),(10,61,'Trống',NULL,NULL),(10,62,'Trống',NULL,NULL),(10,63,'Trống',NULL,NULL),(10,64,'Trống',NULL,NULL),(10,65,'Trống',NULL,NULL),(10,66,'Trống',NULL,NULL),(10,67,'Trống',NULL,NULL),(10,68,'Trống',NULL,NULL),(10,69,'Trống',NULL,NULL),(10,70,'Trống',NULL,NULL),(10,71,'Trống',NULL,NULL),(10,72,'Trống',NULL,NULL),(10,73,'Trống',NULL,NULL),(10,74,'Trống',NULL,NULL),(10,75,'Trống',NULL,NULL),(10,76,'Trống',NULL,NULL),(10,77,'Trống',NULL,NULL),(10,78,'Trống',NULL,NULL),(10,79,'Trống',NULL,NULL),(10,80,'Trống',NULL,NULL),(10,260,'Trống',NULL,NULL),(10,261,'Trống',NULL,NULL),(10,262,'Trống',NULL,NULL),(10,263,'Trống',NULL,NULL),(11,121,'Trống',NULL,NULL),(11,122,'Trống',NULL,NULL),(11,123,'Trống',NULL,NULL),(11,124,'Trống',NULL,NULL),(11,125,'Trống',NULL,NULL),(11,126,'Trống',NULL,NULL),(11,127,'Trống',NULL,NULL),(11,128,'Trống',NULL,NULL),(11,129,'Trống',NULL,NULL),(11,130,'Trống',NULL,NULL),(11,131,'Trống',NULL,NULL),(11,132,'Trống',NULL,NULL),(11,133,'Trống',NULL,NULL),(11,134,'Trống',NULL,NULL),(11,135,'Trống',NULL,NULL),(11,136,'Trống',NULL,NULL),(11,137,'Trống',NULL,NULL),(11,138,'Trống',NULL,NULL),(11,139,'Trống',NULL,NULL),(11,140,'Trống',NULL,NULL),(11,141,'Trống',NULL,NULL),(11,142,'Trống',NULL,NULL),(11,143,'Trống',NULL,NULL),(11,144,'Trống',NULL,NULL),(11,145,'Trống',NULL,NULL),(11,146,'Trống',NULL,NULL),(11,147,'Trống',NULL,NULL),(11,148,'Trống',NULL,NULL),(11,149,'Trống',NULL,NULL),(11,150,'Trống',NULL,NULL),(11,151,'Trống',NULL,NULL),(11,152,'Trống',NULL,NULL),(11,153,'Trống',NULL,NULL),(11,154,'Trống',NULL,NULL),(11,155,'Trống',NULL,NULL),(11,156,'Trống',NULL,NULL),(11,157,'Trống',NULL,NULL),(11,158,'Trống',NULL,NULL),(11,159,'Trống',NULL,NULL),(11,160,'Trống',NULL,NULL),(11,268,'Trống',NULL,NULL),(11,269,'Trống',NULL,NULL),(11,270,'Trống',NULL,NULL),(11,271,'Trống',NULL,NULL),(12,81,'Trống',NULL,NULL),(12,82,'Trống',NULL,NULL),(12,83,'Trống',NULL,NULL),(12,84,'Trống',NULL,NULL),(12,85,'Trống',NULL,NULL),(12,86,'Trống',NULL,NULL),(12,87,'Trống',NULL,NULL),(12,88,'Trống',NULL,NULL),(12,89,'Trống',NULL,NULL),(12,90,'Trống',NULL,NULL),(12,91,'Trống',NULL,NULL),(12,92,'Trống',NULL,NULL),(12,93,'Trống',NULL,NULL),(12,94,'Trống',NULL,NULL),(12,95,'Trống',NULL,NULL),(12,96,'Trống',NULL,NULL),(12,97,'Trống',NULL,NULL),(12,98,'Trống',NULL,NULL),(12,99,'Trống',NULL,NULL),(12,100,'Trống',NULL,NULL),(12,101,'Trống',NULL,NULL),(12,102,'Trống',NULL,NULL),(12,103,'Trống',NULL,NULL),(12,104,'Trống',NULL,NULL),(12,105,'Trống',NULL,NULL),(12,106,'Trống',NULL,NULL),(12,107,'Trống',NULL,NULL),(12,108,'Trống',NULL,NULL),(12,109,'Trống',NULL,NULL),(12,110,'Trống',NULL,NULL),(12,111,'Trống',NULL,NULL),(12,112,'Trống',NULL,NULL),(12,113,'Trống',NULL,NULL),(12,114,'Trống',NULL,NULL),(12,115,'Trống',NULL,NULL),(12,116,'Trống',NULL,NULL),(12,117,'Trống',NULL,NULL),(12,118,'Trống',NULL,NULL),(12,119,'Trống',NULL,NULL),(12,120,'Trống',NULL,NULL),(12,264,'Trống',NULL,NULL),(12,265,'Trống',NULL,NULL),(12,266,'Trống',NULL,NULL),(12,267,'Trống',NULL,NULL),(13,1,'Trống',NULL,NULL),(13,2,'Trống',NULL,NULL),(13,3,'Trống',NULL,NULL),(13,4,'Trống',NULL,NULL),(13,5,'Trống',NULL,NULL),(13,6,'Trống',NULL,NULL),(13,7,'Trống',NULL,NULL),(13,8,'Trống',NULL,NULL),(13,9,'Trống',NULL,NULL),(13,10,'Trống',NULL,NULL),(13,11,'Trống',NULL,NULL),(13,12,'Trống',NULL,NULL),(13,13,'Trống',NULL,NULL),(13,14,'Trống',NULL,NULL),(13,15,'Trống',NULL,NULL),(13,16,'Trống',NULL,NULL),(13,17,'Trống',NULL,NULL),(13,18,'Trống',NULL,NULL),(13,19,'Trống',NULL,NULL),(13,20,'Trống',NULL,NULL),(13,21,'Trống',NULL,NULL),(13,22,'Trống',NULL,NULL),(13,23,'Trống',NULL,NULL),(13,24,'Trống',NULL,NULL),(13,25,'Trống',NULL,NULL),(13,26,'Trống',NULL,NULL),(13,27,'Trống',NULL,NULL),(13,28,'Trống',NULL,NULL),(13,29,'Trống',NULL,NULL),(13,30,'Trống',NULL,NULL),(13,31,'Trống',NULL,NULL),(13,32,'Trống',NULL,NULL),(13,33,'Trống',NULL,NULL),(13,34,'Trống',NULL,NULL),(13,35,'Trống',NULL,NULL),(13,36,'Trống',NULL,NULL),(13,37,'Trống',NULL,NULL),(13,38,'Trống',NULL,NULL),(13,39,'Trống',NULL,NULL),(13,256,'Trống',NULL,NULL),(13,257,'Trống',NULL,NULL),(13,258,'Trống',NULL,NULL),(13,259,'Trống',NULL,NULL),(14,41,'Trống',NULL,NULL),(14,42,'Trống',NULL,NULL),(14,43,'Trống',NULL,NULL),(14,44,'Trống',NULL,NULL),(14,45,'Trống',NULL,NULL),(14,46,'Trống',NULL,NULL),(14,47,'Trống',NULL,NULL),(14,48,'Trống',NULL,NULL),(14,49,'Trống',NULL,NULL),(14,50,'Trống',NULL,NULL),(14,51,'Trống',NULL,NULL),(14,52,'Trống',NULL,NULL),(14,53,'Trống',NULL,NULL),(14,54,'Trống',NULL,NULL),(14,55,'Trống',NULL,NULL),(14,56,'Trống',NULL,NULL),(14,57,'Trống',NULL,NULL),(14,58,'Trống',NULL,NULL),(14,59,'Trống',NULL,NULL),(14,60,'Trống',NULL,NULL),(14,61,'Trống',NULL,NULL),(14,62,'Trống',NULL,NULL),(14,63,'Trống',NULL,NULL),(14,64,'Trống',NULL,NULL),(14,65,'Trống',NULL,NULL),(14,66,'Trống',NULL,NULL),(14,67,'Trống',NULL,NULL),(14,68,'Trống',NULL,NULL),(14,69,'Trống',NULL,NULL),(14,70,'Trống',NULL,NULL),(14,71,'Trống',NULL,NULL),(14,72,'Trống',NULL,NULL),(14,73,'Trống',NULL,NULL),(14,74,'Trống',NULL,NULL),(14,75,'Trống',NULL,NULL),(14,76,'Trống',NULL,NULL),(14,77,'Trống',NULL,NULL),(14,78,'Trống',NULL,NULL),(14,79,'Trống',NULL,NULL),(14,80,'Trống',NULL,NULL),(14,260,'Trống',NULL,NULL),(14,261,'Trống',NULL,NULL),(14,262,'Trống',NULL,NULL),(14,263,'Trống',NULL,NULL),(15,121,'Trống',NULL,NULL),(15,122,'Trống',NULL,NULL),(15,123,'Trống',NULL,NULL),(15,124,'Trống',NULL,NULL),(15,125,'Trống',NULL,NULL),(15,126,'Trống',NULL,NULL),(15,127,'Trống',NULL,NULL),(15,128,'Trống',NULL,NULL),(15,129,'Trống',NULL,NULL),(15,130,'Trống',NULL,NULL),(15,131,'Trống',NULL,NULL),(15,132,'Trống',NULL,NULL),(15,133,'Trống',NULL,NULL),(15,134,'Trống',NULL,NULL),(15,135,'Trống',NULL,NULL),(15,136,'Trống',NULL,NULL),(15,137,'Trống',NULL,NULL),(15,138,'Trống',NULL,NULL),(15,139,'Trống',NULL,NULL),(15,140,'Trống',NULL,NULL),(15,141,'Trống',NULL,NULL),(15,142,'Trống',NULL,NULL),(15,143,'Trống',NULL,NULL),(15,144,'Trống',NULL,NULL),(15,145,'Trống',NULL,NULL),(15,146,'Trống',NULL,NULL),(15,147,'Trống',NULL,NULL),(15,148,'Trống',NULL,NULL),(15,149,'Trống',NULL,NULL),(15,150,'Trống',NULL,NULL),(15,151,'Trống',NULL,NULL),(15,152,'Trống',NULL,NULL),(15,153,'Trống',NULL,NULL),(15,154,'Trống',NULL,NULL),(15,155,'Trống',NULL,NULL),(15,156,'Trống',NULL,NULL),(15,157,'Trống',NULL,NULL),(15,158,'Trống',NULL,NULL),(15,159,'Trống',NULL,NULL),(15,160,'Trống',NULL,NULL),(15,268,'Trống',NULL,NULL),(15,269,'Trống',NULL,NULL),(15,270,'Trống',NULL,NULL),(15,271,'Trống',NULL,NULL),(16,1,'Trống',NULL,NULL),(16,2,'Trống',NULL,NULL),(16,3,'Trống',NULL,NULL),(16,4,'Trống',NULL,NULL),(16,5,'Trống',NULL,NULL),(16,6,'Trống',NULL,NULL),(16,7,'Trống',NULL,NULL),(16,8,'Trống',NULL,NULL),(16,9,'Trống',NULL,NULL),(16,10,'Trống',NULL,NULL),(16,11,'Trống',NULL,NULL),(16,12,'Trống',NULL,NULL),(16,13,'Trống',NULL,NULL),(16,14,'Trống',NULL,NULL),(16,15,'Trống',NULL,NULL),(16,16,'Trống',NULL,NULL),(16,17,'Trống',NULL,NULL),(16,18,'Trống',NULL,NULL),(16,19,'Trống',NULL,NULL),(16,20,'Trống',NULL,NULL),(16,21,'Trống',NULL,NULL),(16,22,'Trống',NULL,NULL),(16,23,'Trống',NULL,NULL),(16,24,'Trống',NULL,NULL),(16,25,'Trống',NULL,NULL),(16,26,'Trống',NULL,NULL),(16,27,'Trống',NULL,NULL),(16,28,'Trống',NULL,NULL),(16,29,'Trống',NULL,NULL),(16,30,'Trống',NULL,NULL),(16,31,'Trống',NULL,NULL),(16,32,'Trống',NULL,NULL),(16,33,'Trống',NULL,NULL),(16,34,'Trống',NULL,NULL),(16,35,'Trống',NULL,NULL),(16,36,'Trống',NULL,NULL),(16,37,'Trống',NULL,NULL),(16,38,'Trống',NULL,NULL),(16,39,'Trống',NULL,NULL),(16,256,'Trống',NULL,NULL),(16,257,'Trống',NULL,NULL),(16,258,'Trống',NULL,NULL),(16,259,'Trống',NULL,NULL),(17,41,'Trống',NULL,NULL),(17,42,'Trống',NULL,NULL),(17,43,'Trống',NULL,NULL),(17,44,'Trống',NULL,NULL),(17,45,'Trống',NULL,NULL),(17,46,'Trống',NULL,NULL),(17,47,'Trống',NULL,NULL),(17,48,'Trống',NULL,NULL),(17,49,'Trống',NULL,NULL),(17,50,'Trống',NULL,NULL),(17,51,'Trống',NULL,NULL),(17,52,'Trống',NULL,NULL),(17,53,'Trống',NULL,NULL),(17,54,'Trống',NULL,NULL),(17,55,'Trống',NULL,NULL),(17,56,'Trống',NULL,NULL),(17,57,'Trống',NULL,NULL),(17,58,'Trống',NULL,NULL),(17,59,'Trống',NULL,NULL),(17,60,'Trống',NULL,NULL),(17,61,'Trống',NULL,NULL),(17,62,'Trống',NULL,NULL),(17,63,'Trống',NULL,NULL),(17,64,'Trống',NULL,NULL),(17,65,'Trống',NULL,NULL),(17,66,'Trống',NULL,NULL),(17,67,'Trống',NULL,NULL),(17,68,'Trống',NULL,NULL),(17,69,'Trống',NULL,NULL),(17,70,'Trống',NULL,NULL),(17,71,'Trống',NULL,NULL),(17,72,'Trống',NULL,NULL),(17,73,'Trống',NULL,NULL),(17,74,'Trống',NULL,NULL),(17,75,'Trống',NULL,NULL),(17,76,'Trống',NULL,NULL),(17,77,'Trống',NULL,NULL),(17,78,'Trống',NULL,NULL),(17,79,'Trống',NULL,NULL),(17,80,'Trống',NULL,NULL),(17,260,'Trống',NULL,NULL),(17,261,'Trống',NULL,NULL),(17,262,'Trống',NULL,NULL),(17,263,'Trống',NULL,NULL),(18,81,'Trống',NULL,NULL),(18,82,'Trống',NULL,NULL),(18,83,'Trống',NULL,NULL),(18,84,'Trống',NULL,NULL),(18,85,'Trống',NULL,NULL),(18,86,'Trống',NULL,NULL),(18,87,'Trống',NULL,NULL),(18,88,'Trống',NULL,NULL),(18,89,'Trống',NULL,NULL),(18,90,'Trống',NULL,NULL),(18,91,'Trống',NULL,NULL),(18,92,'Trống',NULL,NULL),(18,93,'Trống',NULL,NULL),(18,94,'Trống',NULL,NULL),(18,95,'Trống',NULL,NULL),(18,96,'Trống',NULL,NULL),(18,97,'Trống',NULL,NULL),(18,98,'Trống',NULL,NULL),(18,99,'Trống',NULL,NULL),(18,100,'Trống',NULL,NULL),(18,101,'Trống',NULL,NULL),(18,102,'Trống',NULL,NULL),(18,103,'Trống',NULL,NULL),(18,104,'Trống',NULL,NULL),(18,105,'Trống',NULL,NULL),(18,106,'Trống',NULL,NULL),(18,107,'Trống',NULL,NULL),(18,108,'Trống',NULL,NULL),(18,109,'Trống',NULL,NULL),(18,110,'Trống',NULL,NULL),(18,111,'Trống',NULL,NULL),(18,112,'Trống',NULL,NULL),(18,113,'Trống',NULL,NULL),(18,114,'Trống',NULL,NULL),(18,115,'Trống',NULL,NULL),(18,116,'Trống',NULL,NULL),(18,117,'Trống',NULL,NULL),(18,118,'Trống',NULL,NULL),(18,119,'Trống',NULL,NULL),(18,120,'Trống',NULL,NULL),(18,264,'Trống',NULL,NULL),(18,265,'Trống',NULL,NULL),(18,266,'Trống',NULL,NULL),(18,267,'Trống',NULL,NULL),(19,1,'Trống',NULL,NULL),(19,2,'Trống',NULL,NULL),(19,3,'Trống',NULL,NULL),(19,4,'Trống',NULL,NULL),(19,5,'Trống',NULL,NULL),(19,6,'Trống',NULL,NULL),(19,7,'Trống',NULL,NULL),(19,8,'Trống',NULL,NULL),(19,9,'Trống',NULL,NULL),(19,10,'Trống',NULL,NULL),(19,11,'Trống',NULL,NULL),(19,12,'Trống',NULL,NULL),(19,13,'Trống',NULL,NULL),(19,14,'Trống',NULL,NULL),(19,15,'Trống',NULL,NULL),(19,16,'Trống',NULL,NULL),(19,17,'Trống',NULL,NULL),(19,18,'Trống',NULL,NULL),(19,19,'Trống',NULL,NULL),(19,20,'Trống',NULL,NULL),(19,21,'Trống',NULL,NULL),(19,22,'Trống',NULL,NULL),(19,23,'Trống',NULL,NULL),(19,24,'Trống',NULL,NULL),(19,25,'Trống',NULL,NULL),(19,26,'Trống',NULL,NULL),(19,27,'Trống',NULL,NULL),(19,28,'Trống',NULL,NULL),(19,29,'Trống',NULL,NULL),(19,30,'Trống',NULL,NULL),(19,31,'Trống',NULL,NULL),(19,32,'Trống',NULL,NULL),(19,33,'Trống',NULL,NULL),(19,34,'Trống',NULL,NULL),(19,35,'Trống',NULL,NULL),(19,36,'Trống',NULL,NULL),(19,37,'Trống',NULL,NULL),(19,38,'Trống',NULL,NULL),(19,39,'Trống',NULL,NULL),(19,256,'Trống',NULL,NULL),(19,257,'Trống',NULL,NULL),(19,258,'Trống',NULL,NULL),(19,259,'Trống',NULL,NULL),(20,1,'Trống',NULL,NULL),(20,2,'Trống',NULL,NULL),(20,3,'Trống',NULL,NULL),(20,4,'Trống',NULL,NULL),(20,5,'Trống',NULL,NULL),(20,6,'Trống',NULL,NULL),(20,7,'Trống',NULL,NULL),(20,8,'Trống',NULL,NULL),(20,9,'Trống',NULL,NULL),(20,10,'Trống',NULL,NULL),(20,11,'Trống',NULL,NULL),(20,12,'Trống',NULL,NULL),(20,13,'Trống',NULL,NULL),(20,14,'Trống',NULL,NULL),(20,15,'Trống',NULL,NULL),(20,16,'Trống',NULL,NULL),(20,17,'Trống',NULL,NULL),(20,18,'Trống',NULL,NULL),(20,19,'Trống',NULL,NULL),(20,20,'Trống',NULL,NULL),(20,21,'Trống',NULL,NULL),(20,22,'Trống',NULL,NULL),(20,23,'Trống',NULL,NULL),(20,24,'Trống',NULL,NULL),(20,25,'Trống',NULL,NULL),(20,26,'Trống',NULL,NULL),(20,27,'Trống',NULL,NULL),(20,28,'Trống',NULL,NULL),(20,29,'Trống',NULL,NULL),(20,30,'Trống',NULL,NULL),(20,31,'Trống',NULL,NULL),(20,32,'Trống',NULL,NULL),(20,33,'Trống',NULL,NULL),(20,34,'Trống',NULL,NULL),(20,35,'Trống',NULL,NULL),(20,36,'Trống',NULL,NULL),(20,37,'Trống',NULL,NULL),(20,38,'Trống',NULL,NULL),(20,39,'Trống',NULL,NULL),(20,256,'Trống',NULL,NULL),(20,257,'Trống',NULL,NULL),(20,258,'Trống',NULL,NULL),(20,259,'Trống',NULL,NULL),(21,81,'Trống',NULL,NULL),(21,82,'Trống',NULL,NULL),(21,83,'Trống',NULL,NULL),(21,84,'Trống',NULL,NULL),(21,85,'Trống',NULL,NULL),(21,86,'Trống',NULL,NULL),(21,87,'Trống',NULL,NULL),(21,88,'Trống',NULL,NULL),(21,89,'Trống',NULL,NULL),(21,90,'Trống',NULL,NULL),(21,91,'Trống',NULL,NULL),(21,92,'Trống',NULL,NULL),(21,93,'Trống',NULL,NULL),(21,94,'Trống',NULL,NULL),(21,95,'Trống',NULL,NULL),(21,96,'Trống',NULL,NULL),(21,97,'Trống',NULL,NULL),(21,98,'Trống',NULL,NULL),(21,99,'Trống',NULL,NULL),(21,100,'Trống',NULL,NULL),(21,101,'Trống',NULL,NULL),(21,102,'Trống',NULL,NULL),(21,103,'Trống',NULL,NULL),(21,104,'Trống',NULL,NULL),(21,105,'Trống',NULL,NULL),(21,106,'Trống',NULL,NULL),(21,107,'Trống',NULL,NULL),(21,108,'Trống',NULL,NULL),(21,109,'Trống',NULL,NULL),(21,110,'Trống',NULL,NULL),(21,111,'Trống',NULL,NULL),(21,112,'Trống',NULL,NULL),(21,113,'Trống',NULL,NULL),(21,114,'Trống',NULL,NULL),(21,115,'Trống',NULL,NULL),(21,116,'Trống',NULL,NULL),(21,117,'Trống',NULL,NULL),(21,118,'Trống',NULL,NULL),(21,119,'Trống',NULL,NULL),(21,120,'Trống',NULL,NULL),(21,264,'Trống',NULL,NULL),(21,265,'Trống',NULL,NULL),(21,266,'Trống',NULL,NULL),(21,267,'Trống',NULL,NULL),(22,41,'Trống',NULL,NULL),(22,42,'Trống',NULL,NULL),(22,43,'Trống',NULL,NULL),(22,44,'Trống',NULL,NULL),(22,45,'Trống',NULL,NULL),(22,46,'Trống',NULL,NULL),(22,47,'Trống',NULL,NULL),(22,48,'Trống',NULL,NULL),(22,49,'Trống',NULL,NULL),(22,50,'Trống',NULL,NULL),(22,51,'Trống',NULL,NULL),(22,52,'Trống',NULL,NULL),(22,53,'Trống',NULL,NULL),(22,54,'Trống',NULL,NULL),(22,55,'Trống',NULL,NULL),(22,56,'Trống',NULL,NULL),(22,57,'Trống',NULL,NULL),(22,58,'Trống',NULL,NULL),(22,59,'Trống',NULL,NULL),(22,60,'Trống',NULL,NULL),(22,61,'Trống',NULL,NULL),(22,62,'Trống',NULL,NULL),(22,63,'Trống',NULL,NULL),(22,64,'Trống',NULL,NULL),(22,65,'Trống',NULL,NULL),(22,66,'Trống',NULL,NULL),(22,67,'Trống',NULL,NULL),(22,68,'Trống',NULL,NULL),(22,69,'Trống',NULL,NULL),(22,70,'Trống',NULL,NULL),(22,71,'Trống',NULL,NULL),(22,72,'Trống',NULL,NULL),(22,73,'Trống',NULL,NULL),(22,74,'Trống',NULL,NULL),(22,75,'Trống',NULL,NULL),(22,76,'Trống',NULL,NULL),(22,77,'Trống',NULL,NULL),(22,78,'Trống',NULL,NULL),(22,79,'Trống',NULL,NULL),(22,80,'Trống',NULL,NULL),(22,260,'Trống',NULL,NULL),(22,261,'Trống',NULL,NULL),(22,262,'Trống',NULL,NULL),(22,263,'Trống',NULL,NULL),(23,121,'Trống',NULL,NULL),(23,122,'Trống',NULL,NULL),(23,123,'Trống',NULL,NULL),(23,124,'Trống',NULL,NULL),(23,125,'Trống',NULL,NULL),(23,126,'Trống',NULL,NULL),(23,127,'Trống',NULL,NULL),(23,128,'Trống',NULL,NULL),(23,129,'Trống',NULL,NULL),(23,130,'Trống',NULL,NULL),(23,131,'Trống',NULL,NULL),(23,132,'Trống',NULL,NULL),(23,133,'Trống',NULL,NULL),(23,134,'Trống',NULL,NULL),(23,135,'Trống',NULL,NULL),(23,136,'Trống',NULL,NULL),(23,137,'Trống',NULL,NULL),(23,138,'Trống',NULL,NULL),(23,139,'Trống',NULL,NULL),(23,140,'Trống',NULL,NULL),(23,141,'Trống',NULL,NULL),(23,142,'Trống',NULL,NULL),(23,143,'Trống',NULL,NULL),(23,144,'Trống',NULL,NULL),(23,145,'Trống',NULL,NULL),(23,146,'Trống',NULL,NULL),(23,147,'Trống',NULL,NULL),(23,148,'Trống',NULL,NULL),(23,149,'Trống',NULL,NULL),(23,150,'Trống',NULL,NULL),(23,151,'Trống',NULL,NULL),(23,152,'Trống',NULL,NULL),(23,153,'Trống',NULL,NULL),(23,154,'Trống',NULL,NULL),(23,155,'Trống',NULL,NULL),(23,156,'Trống',NULL,NULL),(23,157,'Trống',NULL,NULL),(23,158,'Trống',NULL,NULL),(23,159,'Trống',NULL,NULL),(23,160,'Trống',NULL,NULL),(23,268,'Trống',NULL,NULL),(23,269,'Trống',NULL,NULL),(23,270,'Trống',NULL,NULL),(23,271,'Trống',NULL,NULL),(24,1,'Trống',NULL,NULL),(24,2,'Trống',NULL,NULL),(24,3,'Trống',NULL,NULL),(24,4,'Trống',NULL,NULL),(24,5,'Trống',NULL,NULL),(24,6,'Trống',NULL,NULL),(24,7,'Trống',NULL,NULL),(24,8,'Trống',NULL,NULL),(24,9,'Trống',NULL,NULL),(24,10,'Trống',NULL,NULL),(24,11,'Trống',NULL,NULL),(24,12,'Trống',NULL,NULL),(24,13,'Trống',NULL,NULL),(24,14,'Trống',NULL,NULL),(24,15,'Trống',NULL,NULL),(24,16,'Trống',NULL,NULL),(24,17,'Trống',NULL,NULL),(24,18,'Trống',NULL,NULL),(24,19,'Trống',NULL,NULL),(24,20,'Trống',NULL,NULL),(24,21,'Trống',NULL,NULL),(24,22,'Trống',NULL,NULL),(24,23,'Trống',NULL,NULL),(24,24,'Trống',NULL,NULL),(24,25,'Trống',NULL,NULL),(24,26,'Trống',NULL,NULL),(24,27,'Trống',NULL,NULL),(24,28,'Trống',NULL,NULL),(24,29,'Trống',NULL,NULL),(24,30,'Trống',NULL,NULL),(24,31,'Trống',NULL,NULL),(24,32,'Trống',NULL,NULL),(24,33,'Trống',NULL,NULL),(24,34,'Trống',NULL,NULL),(24,35,'Trống',NULL,NULL),(24,36,'Trống',NULL,NULL),(24,37,'Trống',NULL,NULL),(24,38,'Trống',NULL,NULL),(24,39,'Trống',NULL,NULL),(24,256,'Trống',NULL,NULL),(24,257,'Trống',NULL,NULL),(24,258,'Trống',NULL,NULL),(24,259,'Trống',NULL,NULL),(25,41,'Trống',NULL,NULL),(25,42,'Trống',NULL,NULL),(25,43,'Trống',NULL,NULL),(25,44,'Trống',NULL,NULL),(25,45,'Trống',NULL,NULL),(25,46,'Trống',NULL,NULL),(25,47,'Trống',NULL,NULL),(25,48,'Trống',NULL,NULL),(25,49,'Trống',NULL,NULL),(25,50,'Trống',NULL,NULL),(25,51,'Trống',NULL,NULL),(25,52,'Trống',NULL,NULL),(25,53,'Trống',NULL,NULL),(25,54,'Trống',NULL,NULL),(25,55,'Trống',NULL,NULL),(25,56,'Trống',NULL,NULL),(25,57,'Trống',NULL,NULL),(25,58,'Trống',NULL,NULL),(25,59,'Trống',NULL,NULL),(25,60,'Trống',NULL,NULL),(25,61,'Trống',NULL,NULL),(25,62,'Trống',NULL,NULL),(25,63,'Trống',NULL,NULL),(25,64,'Trống',NULL,NULL),(25,65,'Trống',NULL,NULL),(25,66,'Trống',NULL,NULL),(25,67,'Trống',NULL,NULL),(25,68,'Trống',NULL,NULL),(25,69,'Trống',NULL,NULL),(25,70,'Trống',NULL,NULL),(25,71,'Trống',NULL,NULL),(25,72,'Trống',NULL,NULL),(25,73,'Trống',NULL,NULL),(25,74,'Trống',NULL,NULL),(25,75,'Trống',NULL,NULL),(25,76,'Trống',NULL,NULL),(25,77,'Trống',NULL,NULL),(25,78,'Trống',NULL,NULL),(25,79,'Trống',NULL,NULL),(25,80,'Trống',NULL,NULL),(25,260,'Trống',NULL,NULL),(25,261,'Trống',NULL,NULL),(25,262,'Trống',NULL,NULL),(25,263,'Trống',NULL,NULL);
/*!40000 ALTER TABLE `showtime_seats` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `showtimes`
--

DROP TABLE IF EXISTS `showtimes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `showtimes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `movie_id` int NOT NULL,
  `room_id` int NOT NULL,
  `start_time` datetime NOT NULL,
  `end_time` datetime NOT NULL,
  `format` enum('2D','3D','IMAX') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Mở bán','Đã hủy') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Mở bán',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_showtimes_room_time` (`room_id`,`start_time`,`end_time`),
  KEY `idx_showtimes_movie` (`movie_id`,`start_time`),
  CONSTRAINT `showtimes_ibfk_1` FOREIGN KEY (`movie_id`) REFERENCES `movies` (`id`),
  CONSTRAINT `showtimes_ibfk_2` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`),
  CONSTRAINT `chk_showtimes_time` CHECK ((`end_time` > `start_time`))
) ENGINE=InnoDB AUTO_INCREMENT=26 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `showtimes`
--

LOCK TABLES `showtimes` WRITE;
/*!40000 ALTER TABLE `showtimes` DISABLE KEYS */;
INSERT INTO `showtimes` VALUES (1,1,1,'2026-10-25 19:00:00','2026-10-25 21:05:00','2D','Mở bán','2026-10-15 09:00:00'),(2,2,2,'2026-10-26 20:00:00','2026-10-26 22:10:00','3D','Mở bán','2026-10-15 09:05:00'),(3,1,1,'2026-11-05 19:00:00','2026-11-05 21:05:00','2D','Mở bán','2026-10-20 09:00:00'),(4,3,3,'2026-11-06 18:30:00','2026-11-06 20:30:00','2D','Mở bán','2026-10-20 09:05:00'),(5,2,2,'2026-11-07 20:00:00','2026-11-07 22:10:00','3D','Mở bán','2026-10-20 09:10:00'),(6,4,4,'2026-11-08 14:00:00','2026-11-08 16:15:00','IMAX','Mở bán','2026-10-20 09:15:00'),(7,3,3,'2026-11-02 18:30:00','2026-11-02 20:30:00','2D','Đã hủy','2026-10-20 09:20:00'),(8,7,1,'2026-12-03 18:00:00','2026-12-03 19:58:00','2D','Mở bán','2026-12-01 10:00:00'),(9,7,3,'2026-12-05 20:00:00','2026-12-05 21:58:00','2D','Mở bán','2026-12-01 10:05:00'),(10,8,2,'2026-12-11 17:30:00','2026-12-11 19:35:00','3D','Mở bán','2026-12-01 10:10:00'),(11,8,4,'2026-12-13 20:00:00','2026-12-13 22:05:00','IMAX','Mở bán','2026-12-01 10:15:00'),(12,9,3,'2026-12-18 14:00:00','2026-12-18 15:50:00','2D','Mở bán','2026-12-01 10:20:00'),(13,9,1,'2026-12-20 19:00:00','2026-12-20 20:50:00','2D','Mở bán','2026-12-01 10:25:00'),(14,10,2,'2027-01-08 18:30:00','2027-01-08 20:40:00','3D','Mở bán','2026-12-01 10:30:00'),(15,10,4,'2027-01-09 14:00:00','2027-01-09 16:10:00','IMAX','Mở bán','2026-12-01 10:35:00'),(16,11,1,'2026-12-21 17:00:00','2026-12-21 19:02:00','2D','Mở bán','2026-12-01 10:40:00'),(17,11,2,'2026-12-22 20:00:00','2026-12-22 22:02:00','3D','Mở bán','2026-12-01 10:45:00'),(18,12,3,'2026-12-25 19:00:00','2026-12-25 20:45:00','2D','Mở bán','2026-12-01 10:50:00'),(19,12,1,'2026-12-27 21:00:00','2026-12-27 22:45:00','2D','Mở bán','2026-12-01 10:55:00'),(20,13,1,'2026-12-29 18:00:00','2026-12-29 19:55:00','2D','Mở bán','2026-12-01 11:00:00'),(21,13,3,'2026-12-30 20:00:00','2026-12-30 21:55:00','2D','Mở bán','2026-12-01 11:05:00'),(22,14,2,'2027-01-11 14:00:00','2027-01-11 15:38:00','3D','Mở bán','2026-12-01 11:10:00'),(23,14,4,'2027-01-12 16:00:00','2027-01-12 17:38:00','IMAX','Mở bán','2026-12-01 11:15:00'),(24,15,1,'2027-01-16 19:00:00','2027-01-16 21:08:00','2D','Mở bán','2026-12-01 11:20:00'),(25,15,2,'2027-01-17 20:00:00','2027-01-17 22:08:00','3D','Mở bán','2026-12-01 11:25:00');
/*!40000 ALTER TABLE `showtimes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ticket_prices`
--

DROP TABLE IF EXISTS `ticket_prices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ticket_prices` (
  `id` int NOT NULL AUTO_INCREMENT,
  `seat_type` enum('Thường','VIP','Đôi') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `day_type` enum('Thường','Cuối tuần','Lễ') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `time_from` time NOT NULL,
  `time_to` time NOT NULL,
  `format` enum('2D','3D','IMAX') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `price` decimal(12,0) NOT NULL,
  `effective_from` datetime NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ticket_prices_rule` (`seat_type`,`day_type`,`format`,`effective_from`),
  CONSTRAINT `ticket_prices_chk_1` CHECK ((`price` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ticket_prices`
--

LOCK TABLES `ticket_prices` WRITE;
/*!40000 ALTER TABLE `ticket_prices` DISABLE KEYS */;
INSERT INTO `ticket_prices` VALUES (1,'Thường','Thường','00:00:00','23:59:59','2D',90000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(2,'VIP','Thường','00:00:00','23:59:59','2D',120000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(3,'Đôi','Thường','00:00:00','23:59:59','2D',200000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(4,'Thường','Thường','00:00:00','23:59:59','3D',110000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(5,'VIP','Thường','00:00:00','23:59:59','3D',140000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(6,'Đôi','Thường','00:00:00','23:59:59','3D',220000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(7,'Thường','Thường','00:00:00','23:59:59','IMAX',130000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(8,'VIP','Thường','00:00:00','23:59:59','IMAX',160000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(9,'Đôi','Thường','00:00:00','23:59:59','IMAX',250000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(10,'Thường','Cuối tuần','00:00:00','23:59:59','2D',100000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(11,'VIP','Cuối tuần','00:00:00','23:59:59','2D',130000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(12,'Đôi','Cuối tuần','00:00:00','23:59:59','2D',210000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(13,'Thường','Cuối tuần','00:00:00','23:59:59','3D',120000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(14,'VIP','Cuối tuần','00:00:00','23:59:59','3D',150000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(15,'Đôi','Cuối tuần','00:00:00','23:59:59','3D',230000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(16,'Thường','Lễ','00:00:00','23:59:59','2D',110000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(17,'VIP','Lễ','00:00:00','23:59:59','2D',140000,'2026-01-01 00:00:00','2026-10-30 15:09:27'),(18,'Đôi','Lễ','00:00:00','23:59:59','2D',220000,'2026-01-01 00:00:00','2026-10-30 15:09:27');
/*!40000 ALTER TABLE `ticket_prices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tickets`
--

DROP TABLE IF EXISTS `tickets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tickets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_code` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `qr_code` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `booking_id` int NOT NULL,
  `seat_id` int NOT NULL,
  `showtime_id` int NOT NULL,
  `price` decimal(12,0) NOT NULL,
  `status` enum('Chưa sử dụng','Đã sử dụng','Đã hủy','Đã hoàn tiền') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Chưa sử dụng',
  `scanned_by` int DEFAULT NULL,
  `scanned_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ticket_code` (`ticket_code`),
  KEY `seat_id` (`seat_id`),
  KEY `scanned_by` (`scanned_by`),
  KEY `idx_tickets_showtime_seat` (`showtime_id`,`seat_id`),
  KEY `idx_tickets_booking` (`booking_id`),
  CONSTRAINT `tickets_ibfk_1` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`),
  CONSTRAINT `tickets_ibfk_2` FOREIGN KEY (`seat_id`) REFERENCES `seats` (`id`),
  CONSTRAINT `tickets_ibfk_3` FOREIGN KEY (`showtime_id`) REFERENCES `showtimes` (`id`),
  CONSTRAINT `tickets_ibfk_4` FOREIGN KEY (`scanned_by`) REFERENCES `users` (`id`),
  CONSTRAINT `tickets_chk_1` CHECK ((`price` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tickets`
--

LOCK TABLES `tickets` WRITE;
/*!40000 ALTER TABLE `tickets` DISABLE KEYS */;
INSERT INTO `tickets` VALUES (1,'TK2610200001C4','QR-TK2610200001C4',1,20,1,90000,'Đã sử dụng',2,'2026-10-25 18:40:00','2026-10-20 10:00:00'),(2,'TK2610200001C5','QR-TK2610200001C5',1,21,1,90000,'Đã sử dụng',2,'2026-10-25 18:41:00','2026-10-20 10:00:00'),(3,'TK2610200002D3','QR-TK2610200002D3',2,67,2,140000,'Đã sử dụng',3,'2026-10-26 19:35:00','2026-10-20 14:00:00'),(4,'TK2610200002D4','QR-TK2610200002D4',2,68,2,140000,'Đã sử dụng',3,'2026-10-26 19:36:00','2026-10-20 14:00:00'),(5,'TK2610280003C6','QR-TK2610280003C6',3,22,3,90000,'Chưa sử dụng',NULL,NULL,'2026-10-28 09:00:00'),(6,'TK2610280003C7','QR-TK2610280003C7',3,23,3,90000,'Chưa sử dụng',NULL,NULL,'2026-10-28 09:00:00'),(7,'TK2610280004B2','QR-TK2610280004B2',4,90,4,90000,'Đã hủy',NULL,NULL,'2026-10-28 11:00:00'),(8,'TK2610280004B3','QR-TK2610280004B3',4,91,4,90000,'Đã hủy',NULL,NULL,'2026-10-28 11:00:00'),(9,'TK2610290007F1','QR-TK2610290007F1',7,268,6,250000,'Đã hủy',NULL,NULL,'2026-10-29 15:00:00'),(10,'TK2610210008B2','QR-TK2610210008B2',8,10,1,90000,'Chưa sử dụng',NULL,NULL,'2026-10-21 18:00:00'),(11,'TK2610210008B3','QR-TK2610210008B3',8,11,1,90000,'Chưa sử dụng',NULL,NULL,'2026-10-21 18:00:00'),(12,'TK2610210009D1','QR-TK2610210009D1',9,25,1,120000,'Đã sử dụng',2,'2026-10-25 18:50:00','2026-10-21 19:00:00'),(13,'TK2610210009D2','QR-TK2610210009D2',9,26,1,120000,'Đã sử dụng',2,'2026-10-25 18:51:00','2026-10-21 19:00:00'),(14,'TK2610220010B1','QR-TK2610220010B1',10,49,2,110000,'Đã sử dụng',3,'2026-10-26 19:40:00','2026-10-22 08:00:00'),(15,'TK2610220010B2','QR-TK2610220010B2',10,50,2,110000,'Đã sử dụng',3,'2026-10-26 19:41:00','2026-10-22 08:00:00');
/*!40000 ALTER TABLE `tickets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `full_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `password_hash` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `role` enum('Khách hàng','Nhân viên','Admin') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Khách hàng',
  `status` enum('Hoạt động','Bị khóa') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Hoạt động',
  `date_of_birth` date DEFAULT NULL,
  `avatar_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `social_provider` enum('Google','Facebook') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `social_id` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `failed_attempts` int NOT NULL DEFAULT '0',
  `locked_until` datetime DEFAULT NULL,
  `last_login_at` datetime DEFAULT NULL,
  `notification_preference` enum('email','SMS','push') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'email',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `phone` (`phone`),
  UNIQUE KEY `social_provider` (`social_provider`,`social_id`),
  CONSTRAINT `users_chk_1` CHECK ((`failed_attempts` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'Trần Quản Trị','admin@cinema.vn','0987654301','pbkdf2:sha256:600000$UwgHPtrUuMw$0c4e1b9464a43f7dad5127b05e71e8b6999f70238c5c4ceee5f23133aac50dd3','Admin','Hoạt động','1985-03-12',NULL,NULL,NULL,0,NULL,'2026-10-30 08:00:00','email','2026-01-05 09:00:00','2026-10-30 15:09:27'),(2,'Nguyễn Văn Hùng','hung.nv@cinema.vn','0978123402','pbkdf2:sha256:600000$z-hXY6oujic$6ded0d97804f650c25938308d73afef4addfe3453a037e9993f9ad3c1dc701c1','Nhân viên','Hoạt động','1995-07-21',NULL,NULL,NULL,0,NULL,'2026-10-29 17:30:00','email','2026-01-10 09:00:00','2026-10-30 15:09:27'),(3,'Lê Thị Mai','mai.lt@cinema.vn','0968234503','pbkdf2:sha256:600000$nvC6fYASnco$0696b2d93991f932fe6397521f6d12821da5af776ed6c4920472a5c09e117aa0','Nhân viên','Hoạt động','1998-11-02',NULL,NULL,NULL,0,NULL,'2026-10-29 17:45:00','push','2026-01-10 09:05:00','2026-10-30 15:09:27'),(4,'Phạm Minh Anh','minhanh@gmail.com','0912345604','pbkdf2:sha256:600000$nvg3UoBraAI$66cacc3dc87f7216525661e28726f46b841c3dda8eb104bb2cfe4f435b4b563a','Khách hàng','Hoạt động','2000-05-14',NULL,NULL,NULL,0,NULL,'2026-10-30 07:10:00','email','2026-02-01 10:00:00','2026-10-30 15:09:27'),(5,'Hoàng Gia Bảo','giabao@gmail.com','0934567805','pbkdf2:sha256:600000$uCRBexGNgm8$2952ac527f498df84f3323e419138827a8b1a873fc23b709e679acdba8d6084c','Khách hàng','Hoạt động','1999-09-30',NULL,NULL,NULL,0,NULL,'2026-10-28 20:00:00','SMS','2026-02-03 11:00:00','2026-10-30 15:09:27'),(6,'Vũ Thu Hà','thuha@gmail.com','0945678906','pbkdf2:sha256:600000$DJvu2CEYxg0$18d9230d74e1d94217ba9ea48a56426a13ef01d29308847c48e78ed978620fed','Khách hàng','Hoạt động','2001-12-25',NULL,NULL,NULL,0,NULL,'2026-10-27 09:20:00','email','2026-02-10 12:00:00','2026-10-30 15:09:27'),(7,'Đặng Quốc Khánh','quockhanh@gmail.com','0981234507','pbkdf2:sha256:600000$_rwU8Jqa3Cw$142d87a28b0b30f280afd9b69603d484674c3fd0a601261c750abe54110ccd4a','Khách hàng','Hoạt động','1997-01-08',NULL,NULL,NULL,0,NULL,'2026-10-29 21:00:00','push','2026-03-01 08:30:00','2026-10-30 15:09:27'),(8,'Bùi Ngọc Lan','ngoclan@gmail.com','0976543208','pbkdf2:sha256:600000$sgAXO1oH0Rg$84b5ff2878757325693e53ead622c1a266ef9e5b444e5849ba8ef9e92fb0f868','Khách hàng','Hoạt động','2002-04-18',NULL,'Google','g-104857201',0,NULL,'2026-10-29 22:10:00','email','2026-03-15 19:00:00','2026-10-30 15:09:27'),(9,'Ngô Văn Tùng','vantung@gmail.com','0909876509','pbkdf2:sha256:600000$S0Z5OxI1UEg$f0f423f32fca6839bca3a0f2747ec1074bfac8eaecd0fdc9a56e17b20cf16013','Khách hàng','Bị khóa','1996-08-09',NULL,NULL,NULL,5,'2026-10-30 23:59:00','2026-10-30 06:00:00','email','2026-04-02 14:00:00','2026-10-30 15:09:27');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-16  8:11:35
