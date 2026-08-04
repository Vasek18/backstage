---
'@backstage/connections-node': patch
---

Added support for the new `aws` connection type. A single `aws` connection can be configured with multiple `account` auth entries and an optional `mainAccount` fallback, and lookups select the matching auth entry based on the requested AWS account number or ARN.
