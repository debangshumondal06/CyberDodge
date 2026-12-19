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
