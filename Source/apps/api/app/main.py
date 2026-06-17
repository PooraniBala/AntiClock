from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from contextlib import asynccontextmanager

from app.core.config import get_settings
from app.core.logging import configure_logging
from app.core.errors import (
    NotFoundError,
    UnauthorizedError,
    ForbiddenError,
    ConflictError,
    DomainError,
    not_found_handler,
    unauthorized_handler,
    forbidden_handler,
    conflict_handler,
    domain_error_handler,
    validation_exception_handler,
)
from app.db.client import connect_db, disconnect_db
from app.middleware.request_id import RequestIdMiddleware
from app.modules.health.router import router as health_router
from app.modules.auth.router import router as auth_router
from app.modules.activity.router import router as activity_router
from app.modules.activity.router import task_router
from app.modules.account.router import router as account_router
from app.modules.lead.router import router as lead_router
from app.modules.pipeline.router import router as pipeline_router
from app.modules.contact.router import router as contact_router
from app.modules.kb.router import router as kb_router
from app.modules.ticket.router import router as ticket_router
from app.modules.sla.router import router as sla_router
from app.modules.integration.router import router as integration_router
from app.modules.project.router import router as project_router
from app.modules.contract.router import router as contract_router
from app.modules.invoice.router import router as invoice_router
from app.modules.analytics.router import router as analytics_router
from app.modules.campaign.router import router as campaign_router
from app.modules.comms.router import router as comms_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    await connect_db()
    yield
    await disconnect_db()


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.app_title,
        version=settings.app_version,
        lifespan=lifespan,
        docs_url="/docs",
        openapi_url="/openapi.json",
    )

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.web_origin],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(RequestIdMiddleware)

    # Exception handlers
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    app.add_exception_handler(NotFoundError, not_found_handler)
    app.add_exception_handler(UnauthorizedError, unauthorized_handler)
    app.add_exception_handler(ForbiddenError, forbidden_handler)
    app.add_exception_handler(ConflictError, conflict_handler)
    app.add_exception_handler(DomainError, domain_error_handler)

    # Routers
    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(activity_router)
    app.include_router(task_router)
    app.include_router(account_router)
    app.include_router(lead_router)
    app.include_router(pipeline_router)
    app.include_router(contact_router)
    app.include_router(kb_router)
    app.include_router(ticket_router)
    app.include_router(sla_router)
    app.include_router(integration_router)
    app.include_router(project_router)
    app.include_router(contract_router)
    app.include_router(invoice_router)
    app.include_router(analytics_router)
    app.include_router(campaign_router)
    app.include_router(comms_router)

    return app


app = create_app()
