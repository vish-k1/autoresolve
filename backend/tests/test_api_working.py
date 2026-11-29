import requests

API_URL = "http://localhost:8000"

def test_api_health():
    response = requests.get(API_URL + "/health")
    assert response.ok
    data = response.json()
    assert data["status"] == "ok"
    assert data["app"] == "AutoResolve"
    print("test_api_health passed")

def test_api_login():
    response = requests.post(API_URL + "/api/auth/login-json", json={
        "username": "hod@college.edu",
        "password": "hod123"
    })
    assert response.ok
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "hod@college.edu"
    assert data["user"]["role"] == "hod"
    print("test_api_login passed")

def test_api_login_principal():
    response = requests.post(API_URL + "/api/auth/login-json", json={
        "username": "principal@college.edu",
        "password": "principal123"
    })
    assert response.ok
    data = response.json()
    assert "access_token" in data
    assert data["user"]["role"] == "principal"
    print("test_api_login_principal passed")

def test_api_login_teacher():
    response = requests.post(API_URL + "/api/auth/login-json", json={
        "username": "teacher1@college.edu",
        "password": "teacher123"
    })
    assert response.ok
    data = response.json()
    assert "access_token" in data
    assert data["user"]["role"] == "class_teacher"
    print("test_api_login_teacher passed")

if __name__ == "__main__":
    test_api_health()
    test_api_login()
    test_api_login_principal()
    test_api_login_teacher()
    print("\nAll API tests passed!")