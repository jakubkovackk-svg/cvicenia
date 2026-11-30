
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `kniznica_db` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */;

USE `kniznica_db`;
DROP TABLE IF EXISTS `knihy`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `knihy` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nazov` varchar(150) NOT NULL,
  `autor` varchar(120) NOT NULL,
  `rok` int(11) NOT NULL,
  `cena` decimal(10,2) NOT NULL DEFAULT 0.00,
  `pocet_kusov` int(11) NOT NULL DEFAULT 3,
  `kategoria` varchar(50) NOT NULL DEFAULT 'Beletria',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `knihy` WRITE;
/*!40000 ALTER TABLE `knihy` DISABLE KEYS */;
INSERT INTO `knihy` VALUES (1,'1984','George Orwell',1949,12.90,5,'Sci-Fi'),(2,'The Hobbit','J. R. R. Tolkien',1937,14.50,4,'Fantasy'),(3,'To Kill a Mockingbird','Harper Lee',1960,15.90,3,'Drama'),(4,'Pride and Prejudice','Jane Austen',1813,11.50,6,'Romance'),(5,'The Da Vinci Code','Dan Brown',2003,16.80,5,'Thriller'),(6,'Dune','Frank Herbert',1965,18.90,4,'Sci-Fi'),(7,'The Old Man and the Sea','Ernest Hemingway',1952,10.40,3,'Príbeh'),(8,'Atomic Habits','James Clear',2018,21.50,7,'Self-help'),(9,'A Brief History of Time','Stephen Hawking',1988,19.90,4,'Science'),(10,'The Shining','Stephen King',1977,13.70,5,'Horor'),(11,'The Name of the Rose','Umberto Eco',1980,17.20,3,'Mystery'),(12,'The Little Prince','Antoine de Saint-Exupery',1943,9.80,8,'Detská literatúra'),(13,'Norwegian Wood','Haruki Murakami',1987,12.60,4,'Romance'),(14,'The Pillars of the Earth','Ken Follett',1989,24.90,3,'Historický román'),(15,'Meditations','Marcus Aurelius',180,8.90,6,'Filozofia'),(16,'The Catcher in the Rye','J. D. Salinger',1951,14.20,4,'Coming-of-age'),(17,'The Great Gatsby','F. Scott Fitzgerald',1925,10.90,5,'Klasika'),(18,'Sapiens','Yuval Noah Harari',2011,22.40,6,'History'),(19,'The Alchemist','Paulo Coelho',1988,13.90,5,'Fiction'),(20,'The Lord of the Rings','J. R. R. Tolkien',1954,29.90,4,'Fantasy');
/*!40000 ALTER TABLE `knihy` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `pouzivatelia`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `pouzivatelia` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `meno` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `heslo_hash` varchar(255) NOT NULL,
  `vytvoreny` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `pouzivatelia` WRITE;
/*!40000 ALTER TABLE `pouzivatelia` DISABLE KEYS */;
INSERT INTO `pouzivatelia` VALUES (2,'pavol','palko2@mail.com','$2b$10$79yJNacrEo.Q8pqjZ2WF5O8ImU7nWpOt3fuYo0uPQOsXhVUgywf2u','2026-11-23 10:15:40'),(4,'Jakub','kubko@gmail.com','$2b$10$GJUFvSZ0LI4XwSUhs/SuT.V2BaDpLsXN7fQn5UHORgHmVD4RIV9KW','2026-11-23 10:17:59');
/*!40000 ALTER TABLE `pouzivatelia` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `vypozicky`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `vypozicky` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `pouzivatel_id` int(11) NOT NULL,
  `kniha_id` int(11) NOT NULL,
  `datum_vypozicky` datetime NOT NULL DEFAULT current_timestamp(),
  `vratena` tinyint(1) NOT NULL DEFAULT 0,
  `poznamka` varchar(200) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_vypozicky_pouzivatel` (`pouzivatel_id`),
  KEY `idx_vypozicky_kniha` (`kniha_id`),
  CONSTRAINT `fk_vypozicky_kniha` FOREIGN KEY (`kniha_id`) REFERENCES `knihy` (`id`),
  CONSTRAINT `fk_vypozicky_pouzivatel` FOREIGN KEY (`pouzivatel_id`) REFERENCES `pouzivatelia` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `vypozicky` WRITE;
/*!40000 ALTER TABLE `vypozicky` DISABLE KEYS */;
/*!40000 ALTER TABLE `vypozicky` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;
