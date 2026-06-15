from app.core.response import ok, err


def test_ok_envelope():
    """PLAT-2: ok() shapes data/error/meta correctly."""
    result = ok({"status": "ok"})
    assert result["data"] == {"status": "ok"}
    assert result["error"] is None
    assert result["meta"] is None


def test_ok_with_meta():
    result = ok([1, 2, 3], meta={"total": 3})
    assert result["data"] == [1, 2, 3]
    assert result["meta"] == {"total": 3}


def test_err_envelope():
    """PLAT-2: err() shapes error correctly."""
    result = err("Something went wrong")
    assert result["data"] is None
    assert result["error"] == "Something went wrong"


def test_err_with_meta():
    result = err("Validation error", meta={"fields": [{"field": "name", "message": "required"}]})
    assert result["meta"]["fields"][0]["field"] == "name"
