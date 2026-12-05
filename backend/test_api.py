import asyncio
import httpx

from main import app


def test_all_sentinel_endpoints():
    async def run() -> None:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            health = await client.get("/health")
            assert health.status_code == 200
            assert health.json()["status"] == "ok"

            dash = await client.get("/dashboard")
            assert dash.status_code == 200
            data = dash.json()
            assert data["kpis"]["activeServers"] == 42
            assert len(data["servers"]) == 6
            assert len(data["responseTimeSeries"]) == 42

            tick = await client.post("/tick")
            assert tick.status_code == 200

            srv = await client.post(
                "/servers",
                json={"id": "edge-sg-09", "regionCode": "SG", "role": "Edge"},
            )
            assert srv.status_code == 200
            assert srv.json()["id"] == "edge-sg-09"

            sim = await client.post(
                "/incidents/simulate",
                json={"scenario": "bad_deployment", "serviceId": "gateway-eu-02"},
            )
            assert sim.status_code == 200
            incident = sim.json()
            inc_id = incident["id"]
            high_risk = next(a for a in incident["recommendedActions"] if a["requiresApproval"])

            # High-risk action without approval must return 403
            blocked = await client.post(
                f"/incidents/{inc_id}/remediate",
                json={"actionId": high_risk["id"], "approvedByHuman": False},
            )
            assert blocked.status_code == 403

            # Approving high-risk action resolves and verifies
            approved = await client.post(
                f"/incidents/{inc_id}/remediate",
                json={"actionId": high_risk["id"], "approvedByHuman": True},
            )
            assert approved.status_code == 200
            resolved = approved.json()
            assert resolved["status"] == "Resolved"
            assert resolved["verification"]["verified"] is True

            # Rollback restores safeguard checkpoint
            rb = await client.post(f"/incidents/{inc_id}/rollback/{high_risk['id']}")
            assert rb.status_code == 200
            assert rb.json()["status"] == "Awaiting Approval"

            settings = await client.patch("/settings", json={"autonomousMode": False})
            assert settings.status_code == 200
            assert settings.json()["autonomousMode"] is False

    asyncio.run(run())
