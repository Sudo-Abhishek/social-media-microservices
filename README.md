# 🌐 Social Media Microservices App

A scalable, microservices-based social media platform built with **Node.js** and **Express.js**, leveraging **Redis, RabbitMQ, Docker**, and **VPS deployment**. This project demonstrates microservice architecture, API gateway security, asynchronous event-driven workflows, and CI/CD automation.

---

## 🛠 Tech Stack

- **Backend:** Node.js, Express.js  
- **Caching & Messaging:** Redis, RabbitMQ  
- **Containerization:** Docker  
- **CI/CD:** GitHub Actions  
- **Hosting:** VPS (Hostinger or any Linux server)  
- **Microservices:** API Gateway, Identity Service, Post Service, Search Service, Message Queue Service, Media Service  

---

## 🧩 Microservices Overview

- **API Gateway Service:** Unified entry point for client requests, handles authentication and routing.  
- **Identity Service:** Manages user registration, authentication, JWT-based sessions, and role management.  
- **Post Service:** Handles creation, editing, and deletion of posts.  
- **Search Service:** Enables user and post search functionality.  
- **Message Queue Service:** Handles asynchronous messaging and notifications using RabbitMQ.  
- **Media Service:** Manages media upload, storage, and retrieval for posts.  

---

## 🔄 Workflow

### 1. User Requests
- Requests enter via the **API Gateway**, which validates JWT tokens and routes to respective microservices.  

### 2. Post Creation
- Users create posts via the Post Service.  
- Media attachments are handled by Media Service.  
- Notifications for followers are pushed asynchronously using RabbitMQ.  

### 3. Search & Feed
- Search Service queries Redis cache and backend databases for posts or user profiles.  
- Posts and notifications are delivered in near real-time through asynchronous message queues.  

---

## 📦 Docker Setup

1️⃣ Build all microservices:  
```bash
docker-compose build
