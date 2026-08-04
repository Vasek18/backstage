---
'@backstage/connections': patch
---

Added a new `aws` connection type for AWS account credentials. It supports an `account` auth method for per-account credentials (static keys, profiles, or IAM role assumption) and a `mainAccount` auth method that acts as the fallback for the environment's own account. Connections of this type are looked up by AWS account number or ARN rather than by URL.
