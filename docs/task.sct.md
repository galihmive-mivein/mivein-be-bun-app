<fitur>
Network partition
Disk IO Stress
Disk Space Exhaustion
DNS Resulutions Failure






GET /api/v1/chaos/status/:execution_id
POST /api/v1/chaos/inject


metrics
health

chaosd

Restful API
Elysia.js dan swagger

echo "=== PostgreSQL ===" && (postgres -V 2>/dev/null || psql -V) \
&& echo -e "\n=== Grafana Alloy ===" && alloy --version \
&& echo -e "\n=== Patroni ===" && patroni --version \
&& echo -e "\n=== Consul Agent ===" && consul --version