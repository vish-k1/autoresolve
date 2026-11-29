import pytest
from playwright.sync_api import Page, expect
import time

BASE_URL = "http://localhost:5173"
API_URL = "http://localhost:8000"

# Store the unique email for reuse across tests
TEST_STUDENT_EMAIL = None

def test_login_page_loads(page: Page):
    """Test that login page loads correctly"""
    page.goto(BASE_URL + "/login")
    # Logo is a link with text "AutoResolve"
    expect(page.locator('text="AutoResolve"').first).to_be_visible()
    expect(page.locator('input[type="email"]')).to_be_visible()
    expect(page.locator('input[type="password"]')).to_be_visible()
    expect(page.locator('button[type="submit"]')).to_be_visible()

def test_student_registration(page: Page):
    """Test student registration flow"""
    global TEST_STUDENT_EMAIL
    page.goto(BASE_URL + "/login")
    # Click register link
    page.click('text="Register"')
    expect(page.locator('input[id="full_name"]')).to_be_visible()
    
    # Use unique email to avoid conflicts
    TEST_STUDENT_EMAIL = f"student{int(time.time())}@test.com"
    
    # Fill registration form
    page.fill('input[id="full_name"]', "Test Student")
    page.fill('input[id="email"]', TEST_STUDENT_EMAIL)
    page.fill('input[id="password"]', "password123")
    # Academic year values are "1", "2", "3", "4" not "YEAR_1"
    page.select_option('select[id="academic_year"]', "1")
    page.select_option('select[id="division"]', "A")
    page.click('button[type="submit"]')
    
    # Should redirect to dashboard (auto-login after registration)
    expect(page).to_have_url(BASE_URL + "/dashboard")
    # Check dashboard loads (student name not displayed in UI)
    expect(page.locator("text=Total Complaints")).to_be_visible()

def test_student_login(page: Page):
    """Test student login with existing account"""
    page.goto(BASE_URL + "/login")
    # Use the registered student email
    email = TEST_STUDENT_EMAIL or "student@test.com"
    page.fill('input[type="email"]', email)
    page.fill('input[type="password"]', "password123")
    page.click('button[type="submit"]')
    
    expect(page).to_have_url(BASE_URL + "/dashboard")

def test_hod_login(page: Page):
    """Test HOD login"""
    page.goto(BASE_URL + "/login")
    page.fill('input[type="email"]', "hod@college.edu")
    page.fill('input[type="password"]', "hod123")
    page.click('button[type="submit"]')
    
    expect(page).to_have_url(BASE_URL + "/dashboard")
    # Dashboard shows stats, not user name
    expect(page.locator("text=Total Complaints")).to_be_visible()

def test_principal_login(page: Page):
    """Test Principal login"""
    page.goto(BASE_URL + "/login")
    page.fill('input[type="email"]', "principal@college.edu")
    page.fill('input[type="password"]', "principal123")
    page.click('button[type="submit"]')
    
    expect(page).to_have_url(BASE_URL + "/dashboard")
    expect(page.locator("text=Total Complaints")).to_be_visible()

def test_create_complaint_form(page: Page):
    """Test complaint form loads and can be filled"""
    global TEST_STUDENT_EMAIL
    # Login as student first
    page.goto(BASE_URL + "/login")
    email = TEST_STUDENT_EMAIL or "student@test.com"
    page.fill('input[type="email"]', email)
    page.fill('input[type="password"]', "password123")
    page.click('button[type="submit"]')
    
    # Wait for redirect to dashboard
    expect(page).to_have_url(BASE_URL + "/dashboard")
    
    # Navigate to new complaint
    page.goto(BASE_URL + "/complaints/new")
    expect(page.locator("h1")).to_contain_text("Submit New Complaint")
    
    # Fill complaint form - use correct option values (lowercase from enums)
    page.fill('input[id="title"]', "Test Complaint - Broken AC in classroom")
    page.fill('textarea[id="description"]', "The AC in room 101 is not working properly. It makes loud noises and doesn't cool.")
    # Category values are lowercase like "facilities"
    page.select_option('select[id="category"]', "facilities")
    page.select_option('select[id="visibility"]', "public")
    page.select_option('select[id="academic_year"]', "1")
    page.select_option('select[id="division"]', "A")
    
    # Verify form is filled
    expect(page.locator('input[id="title"]')).to_have_value("Test Complaint - Broken AC in classroom")
    expect(page.locator('textarea[id="description"]')).to_have_value("The AC in room 101 is not working properly. It makes loud noises and doesn't cool.")

def test_teacher_dashboard(page: Page):
    """Test teacher dashboard view"""
    page.goto(BASE_URL + "/login")
    page.fill('input[type="email"]', "teacher1@college.edu")
    page.fill('input[type="password"]', "teacher123")
    page.click('button[type="submit"]')
    
    expect(page).to_have_url(BASE_URL + "/dashboard")
    expect(page.locator("text=Total Complaints")).to_be_visible()

def test_hod_dashboard_stats(page: Page):
    """Test HOD dashboard shows stats"""
    page.goto(BASE_URL + "/login")
    page.fill('input[type="email"]', "hod@college.edu")
    page.fill('input[type="password"]', "hod123")
    page.click('button[type="submit"]')
    
    expect(page).to_have_url(BASE_URL + "/dashboard")
    # Check for stats cards
    expect(page.locator("text=Total Complaints")).to_be_visible()
    expect(page.locator("text=Pending")).to_be_visible()

def test_api_health(page: Page):
    """Test API health endpoint"""
    response = page.request.get(API_URL + "/health")
    assert response.ok
    data = response.json()
    assert data["status"] == "ok"
    assert data["app"] == "AutoResolve"

def test_api_login(page: Page):
    """Test API login endpoint"""
    response = page.request.post(API_URL + "/api/auth/login-json", data={
        "username": "hod@college.edu",
        "password": "hod123"
    })
    assert response.ok
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "hod@college.edu"
    # API returns lowercase role
    assert data["user"]["role"] == "hod"