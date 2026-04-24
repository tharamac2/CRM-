"""
Run with: python seed.py
Creates demo roles and users for all 4 hierarchy levels.
"""
import asyncio
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from app.core.config import settings
from app.core.security import hash_password
from app.models.role import Role
from app.models.user import User
from app.core.database import Base

engine = create_async_engine(settings.DATABASE_URL)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)

DEMO_ROLES = [
    {"name": "Telecaller / BDE", "hierarchy_level": 1, "permissions": {
        "leads.read": "own", "leads.create": True, "tasks.read": "own",
        "messages.send": True, "reports.view": "personal",
    }},
    {"name": "BDM / Team Lead", "hierarchy_level": 2, "permissions": {
        "leads.read": "team", "leads.create": True, "leads.assign": True,
        "deals.read": "team", "deals.create": True, "tasks.assign": True,
        "messages.send": True, "reports.view": "team",
    }},
    {"name": "Operations Manager", "hierarchy_level": 3, "permissions": {
        "leads.read": "all", "leads.assign": True,
        "deals.read": "all", "users.manage": True,
        "messages.send_escalation": "direct", "reports.view": "operational",
        "feedback.review": True,
    }},
    {"name": "Executive / Admin", "hierarchy_level": 4, "permissions": {
        "leads.read": "all", "deals.read": "all", "users.manage": True,
        "system.configure": True, "reports.view": "all", "feedback.review": True,
    }},
]

DEMO_USERS = [
    {"email": "admin@crm.com", "full_name": "Admin User", "password": "Admin@1234", "role_idx": 3, "hierarchy_level": 4},
    {"email": "manager@crm.com", "full_name": "Operations Manager", "password": "Manager@1234", "role_idx": 2, "hierarchy_level": 3},
    {"email": "bdm@crm.com", "full_name": "BDM Lead", "password": "Bdm@1234", "role_idx": 1, "hierarchy_level": 2},
    {"email": "bde@crm.com", "full_name": "BDE Exec", "password": "Bde@1234", "role_idx": 0, "hierarchy_level": 1},
]


async def seed():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with SessionLocal() as db:
        roles = []
        for r in DEMO_ROLES:
            role = Role(**r)
            db.add(role)
            roles.append(role)
        await db.flush()

        manager_map = {}
        users = []
        for i, u in enumerate(DEMO_USERS):
            user = User(
                email=u["email"],
                full_name=u["full_name"],
                password_hash=hash_password(u["password"]),
                role_id=roles[u["role_idx"]].id,
                hierarchy_level=u["hierarchy_level"],
            )
            db.add(user)
            users.append(user)
        await db.flush()

        # Set managers: admin -> manager -> bdm -> bde
        users[1].manager_id = users[0].id  # manager reports to admin
        users[2].manager_id = users[1].id  # bdm reports to manager
        users[3].manager_id = users[2].id  # bde reports to bdm

        await db.commit()

    print("\n✓ Seed complete! Demo credentials:")
    print("  Level 4 (Admin):   admin@crm.com    / Admin@1234")
    print("  Level 3 (Manager): manager@crm.com  / Manager@1234")
    print("  Level 2 (BDM):     bdm@crm.com      / Bdm@1234")
    print("  Level 1 (BDE):     bde@crm.com      / Bde@1234")
    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(seed())
