import pytest
import requests

API_URL = "http://localhost:8000"

def test_api_health():
    """Test API health endpoint"""
    response = requests.get(API_URL + "/health")
    assert response.ok
    data = response.json()
    assert data["status"] == "ok"
    assert data["app"] == "AutoResolve"

def test_api_login():
    """Test API login endpoint"""
    response = requests.post(API_URL + "/api/auth/login-json", json={
        "username": "hod@college.edu",
        "password": "hod123"
    })
    assert response.ok
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "hod@college.edu"
    assert data["user"]["role"] == "hod"  # API returns lowercase

def test_api_login_principal():
    """Test API login for principal"""
    response = requests.post(API_URL + "/api/auth/login-json", json={
        "username": "principal@college.edu",
        "password": "principal123"
    })
    assert response.ok
    data = response.json()
    assert "access_token" in data
    assert data["user"]["role"] == "principal"

def test_api_login_teacher():
    """Test API login for teacher"""
    response = requests.post(API_URL + "/api/auth/login-json", json={
        "username": "teacher1@college.edu",
        "password": "teacher123"
    })
    assert response.ok
    data = response.json()
    assert "access_token" in data
    assert data["user"]["role"] == "class_teacher"

def test_api_create_complaint():
    """Test creating complaint via API"""
    # First login as student
    response = requests.post(API_URL + "/api/auth/login-json", json={
        "username": "student@test.com",
        "password": "password123"
    })
    # Student might not exist, let's register first
    if response.status_code == 401:
        # Register student
        reg = requests.post(API_URL + "/api/auth/register", json={
            "email": "student@test.com",
            "password": "password123",
            "full_name": "Test Student",
            "academic_year": "YEAR_1",
            "division": "A"
        })
        assert reg.ok
        # Login again
        response = requests.post(API_URL + "/api/auth/login-json", json={
            "username": "student@test.com",
            "password": "password123"
        })
    assert response.ok
    token = response.json()["access_token"]
    
    # Create complaint
    headers = {"Authorization": f"Bearer {token}"}
    complaint = requests.post(API_URL + "/api/complaints/json", json={
        "title": "Test Complaint",
        "description": "This is a valid test description.",
        "category": "facilities",
        "visibility": "public",
        "academic_year": "1",
        "division": "A",
        "is_against_teacher": False,
        "is_against_hod": False
    }, headers=headers)
    assert complaint.ok
    data = complaint.json()
    assert "id" in data
    assert data["tracking_id"].startswith("AR-")

if __name__ == "__main__":
    test_api_health()
    print("test_api_health passed")
    test_api_login()
    print("test_api_login passed")
    test_api_login_principal()
    print("test_api_login_principal passed")
    test_api_login_teacher()
    print("test_api_login_teacher passed")
    test_api_create_complaint()
    print("test_api_create_complaint passed")
    print("\nAll API tests passed!")
