def test_healthz(client):
    assert client.get('/healthz').status_code == 200


def test_login_bad_credentials(client):
    r = client.post('/api/auth/login', json={'email': 'x@x', 'password': 'wrong'})
    assert r.status_code == 401


def test_protected_route_requires_token(client):
    assert client.get('/api/m/execution/dossiers').status_code == 401


def test_security_headers(client):
    h = client.get('/healthz').headers
    assert h.get('X-Frame-Options') == 'DENY'
    assert h.get('X-Content-Type-Options') == 'nosniff'


def test_upload_requires_token(client):
    assert client.get('/uploads/nonexistent.pdf').status_code == 401
