from datetime import datetime
from sqlalchemy import Column, DateTime, Integer, String
from app.db.session import Base


class ProcessingHistory(Base):
    __tablename__ = "processing_history"
    id = Column(Integer, primary_key=True, index=True)
    operation = Column(String(20), nullable=False)
    original_filename = Column(String(255), nullable=False)
    output_filename = Column(String(255), nullable=True)
    image_width = Column(Integer, nullable=False)
    image_height = Column(Integer, nullable=False)
    message_size = Column(Integer, nullable=False)
    encryption_algorithm = Column(String(40), nullable=False, default="AES-256-GCM")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)


class Member(Base):
    __tablename__ = "members"
    member_id = Column(String(32), primary_key=True, index=True)
    display_name = Column(String(100), nullable=False)
    password_salt = Column(String(64), nullable=False)
    password_hash = Column(String(128), nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    last_login_at = Column(DateTime, nullable=False, default=datetime.utcnow)
