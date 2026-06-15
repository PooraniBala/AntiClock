"""PLAT-3: Prisma DB client tests."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch


async def test_db_connects():
    """PLAT-3: DB client connects and is accessible."""
    mock_prisma = MagicMock()
    mock_prisma.connect = AsyncMock()
    mock_prisma.disconnect = AsyncMock()

    with patch("app.db.client.Prisma", return_value=mock_prisma):
        from app.db.client import connect_db, disconnect_db, get_db
        # Reset the module-level client
        import app.db.client as db_module
        db_module._client = None

        await connect_db()
        mock_prisma.connect.assert_called_once()

        client = get_db()
        assert client is mock_prisma

        await disconnect_db()
        mock_prisma.disconnect.assert_called_once()
        assert db_module._client is None


async def test_get_db_raises_when_not_connected():
    """PLAT-3: get_db raises RuntimeError if not connected."""
    import app.db.client as db_module
    db_module._client = None

    from app.db.client import get_db
    with pytest.raises(RuntimeError, match="Database not connected"):
        get_db()
