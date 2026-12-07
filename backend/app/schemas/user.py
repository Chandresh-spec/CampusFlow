from typing import Optional
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class ProfileResponse(BaseModel):
    id: Optional[int] = None
    mobile_number: Optional[str] = None
    usn: Optional[str] = None
    sem: Optional[int] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    is_completed: bool = False
    model_config = ConfigDict(from_attributes=True)


class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    role: str
    is_active: bool = True
    email_verified: bool = False
    is_profile_completed: bool = False
    profile: Optional[ProfileResponse] = None

    # Flat convenience aliases for UI consumers
    mobile_number: Optional[str] = None
    usn: Optional[str] = None
    sem: Optional[int] = None
    semester: Optional[int] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    date_joined: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)


class ProfileUpdateRequest(BaseModel):
    email: Optional[str] = None
    mobile_number: Optional[str] = None
    usn: Optional[str] = None
    sem: Optional[int] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None


UserUpdateRequest = ProfileUpdateRequest
