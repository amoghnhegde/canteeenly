
from getpass import getpass

from dotenv import load_dotenv
load_dotenv()

from sqlalchemy import select
from app.database import SessionLocal
from app.models import Admin
from app.security import hash_password

new_username = input("Enter your new admin username: ").strip()
new_password = getpass("Enter your new admin password: ")

if not new_username or not new_password:
    raise SystemExit("Username and password cannot be empty.")

if len(new_username) > 80:
    raise SystemExit("Username must be 80 characters or fewer.")

with SessionLocal() as db:
    existing = db.scalar(
        select(Admin).where(Admin.username == new_username)
    )

    admins = db.scalars(select(Admin).order_by(Admin.id)).all()

    if existing and existing not in admins:
        raise SystemExit("That username is already taken.")

    if admins:
        admin = admins[0]
        admin.username = new_username
        admin.password_hash = hash_password(new_password)
        print("Updating existing admin account.")
    else:
        admin = Admin(
            username=new_username,
            password_hash=hash_password(new_password)
        )
        db.add(admin)
        print("Creating your first admin account.")

    db.commit()

print("Admin account updated successfully!")
