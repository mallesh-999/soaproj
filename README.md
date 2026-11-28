# Enterprise Academic E-Library & Digital Resource Circulation System

A cloud-native, distributed Service-Oriented Architecture (SOA) and microservices platform built with **Spring Boot 3 / 4**, **Spring Cloud (2025.x)**, **Netflix Eureka**, **Spring Cloud Gateway**, **OpenFeign**, **Spring Cloud LoadBalancer**, and **React 18 / Vite**.

---

## 🏛️ Project Architecture & Service Topology

```mermaid
flowchart TB
    Client["Client / React Frontend\n(Vite Dev Server :5173)"]
    Gateway["Spring Cloud API Gateway\n(Port :8080)"]
    Eureka["Netflix Eureka Discovery Server\n(Port :8777)"]

    Client -->|HTTP /api/...| Gateway
    Gateway -.->|Heartbeat & Registry Lookup| Eureka

    subgraph Microservices ["Enterprise Core Microservices"]
        UserService["User & Auth Service\n(Port :2029)\nJWT Token Provider"]
        CatalogService["Catalog Service\n(Port :8081)\nAcademic Books & E-Resources"]
        CirculationService["Circulation Service\n(Port :8082)\nLoans & Overdue Fines"]
        DigitalService["Digital Resource Service\n(Port :8083)\nDigital Passes & Reservations"]
    end

    Gateway -->|lb://user-service| UserService
    Gateway -->|lb://catalog-service| CatalogService
    Gateway -->|lb://circulation-service| CirculationService
    Gateway -->|lb://digital-resource-service| DigitalService

    CirculationService -->|OpenFeign Client| CatalogService
    DigitalService -->|@LoadBalanced RestClient| CatalogService

    UserService -.->|Register Instance| Eureka
    CatalogService -.->|Register Instance| Eureka
    CirculationService -.->|Register Instance| Eureka
    DigitalService -.->|Register Instance| Eureka
```

---

## 📋 Microservice Identification & Port Allocation

| Microservice Name | Folder Directory | Port | Eureka Service ID | Key Responsibilities & Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **Eureka Server** | `eurekaserverapp` | `8777` | `EUREKASERVERAPP` | Service registry, health monitoring, peer discovery. |
| **API Gateway** | `apigateway` | `8080` | `API-GATEWAY` | Dynamic route predicate resolution (`lb://`), global CORS headers. |
| **User Service** | `userservice` | `2029` | `USER-SERVICE` | Student/Faculty/Librarian RBAC, HMAC-SHA256 JWT auth & verification. |
| **Catalog Service** | `catalog-service` | `8081` | `CATALOG-SERVICE` | Academic resources CRUD, ISBN lookup, stock mutation (`adjust-copies`). |
| **Circulation Service** | `circulation-service` | `8082` | `CIRCULATION-SERVICE` | Book issue/return, loan renewal, overdue fine rules, **OpenFeign** integration. |
| **Digital Resource Service** | `digital-resource-service` | `8083` | `DIGITAL-RESOURCE-SERVICE` | Digital access passes, hold queues, **`@LoadBalanced` RestClient** balancing. |
| **Web Frontend** | `elibrary-frontend` | `5173` | N/A | Modern React 18 SPA with Catalog Explorer, Circulation Desk, and Admin CRUD. |

---

## 🚀 Execution & Startup Order

Always start the services in the following sequence:

### Step 1: Start Eureka Discovery Server (Port 8777)
```powershell
cd spring-microservices\eurekaserverapp
.\mvnw.cmd spring-boot:run
```
*Verify dashboard at: [http://localhost:8777](http://localhost:8777)*

### Step 2: Start API Gateway (Port 8080)
```powershell
cd spring-microservices\apigateway
.\mvnw.cmd spring-boot:run
```

### Step 3: Start User Service (Port 2029)
```powershell
cd spring-microservices\userservice
.\mvnw.cmd spring-boot:run
```

### Step 4: Start Catalog Service (Port 8081)
```powershell
cd spring-microservices\catalog-service
.\mvnw.cmd spring-boot:run
```

### Step 5: Start Circulation Service (Port 8082)
```powershell
cd spring-microservices\circulation-service
.\mvnw.cmd spring-boot:run
```

### Step 6: Start Digital Resource Service (Port 8083)
```powershell
cd spring-microservices\digital-resource-service
.\mvnw.cmd spring-boot:run
```

### Step 7: Start React Frontend (Port 5173)
```powershell
cd elibrary-frontend
npm run dev
```
*Open application in browser at: [http://localhost:5173](http://localhost:5173)*

---

## ⚖️ Demonstrating Client-Side Load Balancing

To demonstrate client-side load balancing across multiple instances of `catalog-service`:

1. Start the first instance on default port `8081`:
   ```powershell
   cd spring-microservices\catalog-service
   .\mvnw.cmd spring-boot:run
   ```
2. In a separate terminal, launch a second instance on port `8084`:
   ```powershell
   cd spring-microservices\catalog-service
   .\mvnw.cmd spring-boot:run -Dspring-boot.run.arguments="--server.port=8084"
   ```
3. Refresh Eureka dashboard at [http://localhost:8777](http://localhost:8777). You will see:
   `CATALOG-SERVICE: 2 instances (8081, 8084)`
4. When `digital-resource-service` or `circulation-service` makes requests via `http://catalog-service`, Spring Cloud LoadBalancer automatically alternates requests round-robin across instance 8081 and 8084!

---

## 🔑 REST API Reference (via API Gateway :8080)

### 1. User & Authentication Service (`/user/**`)
- `POST /user/signup` - Register user (`username, password, role, fullName, department`)
- `POST /user/signin` - Authenticate user, returns HMAC-SHA256 JWT
- `GET /user/validate` - Validates `Authorization: Bearer <token>`
- `GET /user/profile/{username}` - Retrieve academic user profile
- `GET /user/all` - List all institutional users

### 2. Academic Catalog Microservice (`/catalog/**`)
- `GET /catalog` - List all resources (optional query params: `?category=...&type=...`)
- `GET /catalog/{id}` - Lookup resource by ID
- `GET /catalog/isbn/{isbn}` - Lookup resource by ISBN
- `GET /catalog/search?query=...` - Case-insensitive title/author search
- `POST /catalog` - Create new academic resource (Admin)
- `PUT /catalog/{id}` - Update resource metadata
- `DELETE /catalog/{id}` - Retire/delete resource
- `PUT /catalog/{id}/adjust-copies?delta=-1` - Inter-service stock decrement/increment
- `POST /catalog/seed` - Pre-populates realistic computer science and engineering curriculum books

### 3. Circulation Microservice (`/circulation/**`)
- `POST /circulation/issue?bookId=...&userId=...&username=...&userRole=...` - Check out physical copy (calls Catalog Service via OpenFeign)
- `POST /circulation/return/{id}` - Process book return, calculates overdue fines, restores stock
- `POST /circulation/renew/{id}` - Extends loan duration by 14 days (up to 2 times)
- `GET /circulation` - All circulation records
- `GET /circulation/user/{username}` - User active loans and history
- `GET /circulation/active` - Active borrowed books
- `GET /circulation/overdue` - Overdue items with fine calculations

### 4. Digital Resource Microservice (`/digital/**`)
- `POST /digital/access?bookId=...&userId=...&username=...&accessType=...` - Issue digital reading pass / download token (calls Catalog Service via `@LoadBalanced` RestClient)
- `POST /digital/reserve?bookId=...&userId=...&username=...` - Place hold queue reservation on physical book
- `GET /digital/user/{username}` - Retrieve user digital passes & hold queue
- `GET /digital/active` - All active digital sessions
- `PUT /digital/{id}/cancel` - Cancel active hold reservation
- `DELETE /digital/{id}` - Delete digital access record
