# Networking, Elastic IP & Route53 DNS

Public addresses, firewall rules and DNS for instances. Base URL: `https://apis.fotohub.app/compute/v1`.

```bash
export FOTOHUB_API_KEY="YOUR_API_KEY"
BASE=https://apis.fotohub.app/compute/v1/instances/YOUR_INSTANCE_ID
AUTH="Authorization: Bearer $FOTOHUB_API_KEY"
```

## Elastic IP (Static Public IP)

A normal public IP can change when an instance is stopped and started. An Elastic IP stays.

```bash
curl -X POST -H "$AUTH" $BASE/elastic-ip     # {"public_ip": "...", "allocation_id": "eipalloc-..."}
curl -X DELETE -H "$AUTH" $BASE/elastic-ip   # release
```

Release the address before or when you terminate the instance.

## Security Group Rules (firewall)

```bash
curl -H "$AUTH" $BASE/security-groups

# allow HTTPS from anywhere
curl -X POST $BASE/security-rules -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"protocol": "tcp", "port": 443, "cidr": "0.0.0.0/0", "description": "https"}'

# a port range, one source address
curl -X POST $BASE/security-rules -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"protocol": "tcp", "from_port": 8000, "to_port": 8100, "cidr": "203.0.113.10/32"}'

# remove: send the same protocol, ports and cidr
curl -X DELETE $BASE/security-rules -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"protocol": "tcp", "port": 443, "cidr": "0.0.0.0/0"}'
```

`protocol`: `tcp`, `udp`, `icmp` or `-1` (all). `direction`: `inbound` (default) or `outbound`. Always send `port` or `from_port` and `to_port`.

::: warning
A security group can be shared by several instances, so a rule may apply to more than one machine. Restrict `cidr` to the addresses that need access, and never expose databases or model servers to `0.0.0.0/0`.
:::

## A Name under compute.fotohub.app

```bash
curl -X POST $BASE/domain -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"subdomain": "my-demo"}'
# {"domain": "my-demo.compute.fotohub.app", "ip": "...", "ttl": 60, "dns_active": true, "note": ""}

curl -X DELETE -H "$AUTH" $BASE/domain
```

The subdomain takes `a-z`, digits and hyphens (up to 63 characters). `409` means it is taken. If `dns_active` is `false` the DNS record was not created. TLS is up to you, for example with the `nginx-certbot` [preset](/compute/startup-scripts-presets) and `sudo certbot --nginx -d my-demo.compute.fotohub.app`.

## Your Own Domain (Route53 zones)

```bash
API=https://apis.fotohub.app/compute/v1

curl -X POST $API/dns/zones -H "$AUTH" -H "Content-Type: application/json" -d '{"domain": "example.com"}'
# the zone object has "id", "nameservers", "status": "pending_delegation"
```

Set those `nameservers` at your registrar, then:

```bash
ZONE=YOUR_ZONE_ID
curl -X POST -H "$AUTH" $API/dns/zones/$ZONE/verify

curl -X POST $API/dns/zones/$ZONE/records -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"name": "api", "type": "A", "values": ["203.0.113.25"], "ttl": 300}'

curl -H "$AUTH" $API/dns/zones/$ZONE/records

curl -X DELETE $API/dns/zones/$ZONE/records -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"name": "api.example.com", "type": "A", "values": ["203.0.113.25"], "ttl": 300}'

curl -X POST $API/dns/zones/$ZONE/point-to-instance -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"instance_id": "YOUR_INSTANCE_ID", "subdomain": "app"}'

curl -X POST $API/dns/zones/$ZONE/setup-email -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"provider": "google"}'
```

Use `values` (a list), not `value`. Up to 10 zones per user.
