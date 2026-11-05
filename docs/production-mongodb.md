# Production MongoDB Guidelines

This document outlines the strict production database requirements for the Nexus BloodBank application.

## 1. Production MongoDB Requirements
The application leverages multi-document transactions extensively to guarantee atomic business workflows (e.g., deducting blood inventory precisely when reserving a unit).

**CRITICAL REQUIREMENT:** The MongoDB deployment MUST support multi-document transactions.
- Standalone MongoDB instances are strictly rejected at startup.
- You MUST use a **MongoDB Replica Set** or a **MongoDB Atlas** cluster.

## 2. Atlas vs Self-Managed Replica Set
- **MongoDB Atlas** is the strongly recommended option. It automatically handles replica set configuration, failover, backup, and connection strings natively.
- **Self-Managed Replica Set** (Docker/VMs) is supported but requires explicit provisioning of at least 3 nodes (Primary, Secondary, Arbiter/Secondary) and the `?replicaSet=rsName` connection string parameter.

## 3. Required Environment Variables
| Variable | Environment | Format |
|----------|-------------|--------|
| `MONGODB_URI` | `production` | Absolute MongoDB connection string. |

## 4. Safe MONGODB_URI Examples
*MongoDB Atlas SRV Format:*
`mongodb+srv://<username>:<password>@<cluster-url>.mongodb.net/<database>?retryWrites=true&w=majority`

*Self-Managed Replica Set Format:*
`mongodb://<user>:<pwd>@<node1>:27017,<node2>:27017,<node3>:27017/<database>?replicaSet=<rsName>&authSource=admin`

## 5. Database User / Permissions
- Create a dedicated database user (e.g., `bloodbank_app_user`).
- Assign only the `readWrite` built-in role strictly for the specific `<database>` used by the application.
- Do NOT use the Atlas `atlasAdmin` or MongoDB `root` user for the application connection string.

## 6. TLS Requirements
- Production database connections must enforce TLS/SSL.
- Atlas clusters mandate TLS by default (`tls=true` is natively enforced by `mongodb+srv://`).

## 7. Network Access Guidance
- Whitelist ONLY the exact IP addresses of your backend API deployment instances (e.g., AWS Elastic Beanstalk NAT IPs, Vercel/Render static IPs) inside your MongoDB firewall/Atlas Network Access panel.
- Disable `0.0.0.0/0` (Allow Access from Anywhere).

## 8. Replica-Set / Transaction Requirement
The backend codebase validates this at startup.
If a single-node standalone instance is provided, the Express process will emit a critical error:
`CRITICAL STARTUP FAILURE: UNSUPPORTED MONGODB DEPLOYMENT` and execute `process.exit(1)`.

## 9. Transaction Verification Procedure
Once deployed, the `GET /api/v1/health` endpoint serves as the primary readiness probe. To functionally verify transactions post-deployment without seeding data:
1. Trigger a safe transaction block (e.g., initializing a checkout via the Payment Workflow).
2. The transaction will either commit cleanly or abort on HTTP 400. Standalone deployments will instantly crash the request with `Transaction numbers are only allowed on a replica set member`.

## 10. Health Endpoint Verification
The `GET /api/v1/health` dynamically queries `mongoose.connection.readyState`.
- `200 OK`: Database connected and responsive.
- `503 Service Unavailable`: MongoDB connection lost.

## 11. Failure Behavior
- **Missing URI**: Application will fast-fail before listening on any ports.
- **Invalid Credentials**: Application emits an authentication error and executes `process.exit(1)`.
- **Connection Drops (Post-Start)**: Application continues to serve memory-cached assets while rejecting transactional/read queries with `503` via the Health Endpoint.

## 12. Backup/Restore Considerations
Ensure continuous automated backups (e.g., Atlas Cloud Backups). Data restoration must restore the entire replica set consistently at a specific point in time to avoid orphaned transaction logs.

## 13. Secret-Handling Requirements
- NEVER commit `MONGODB_URI` containing passwords into Git.
- Ensure the Frontend Vite build (`client/.env`) NEVER receives the `MONGODB_URI`.

## 14. Pre-Deployment Database Checklist
- [ ] MongoDB Atlas cluster provisioned (M10 or higher recommended).
- [ ] Network Access IP whitelist established.
- [ ] Dedicated `readWrite` user created.
- [ ] Environment variable securely injected into CI/CD / Hosting provider.
- [ ] TLS is active.
