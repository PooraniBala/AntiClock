import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import { apiLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';
import { leadRouter } from './modules/leads/lead.router';
import contactRouter, { myTasksRouter, unmatchedEmailsRouter } from './modules/contacts/contact.router';
import accountRouter from './modules/accounts/account.router';

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173' }));
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/api/', apiLimiter);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/v1/leads', leadRouter);
app.use('/api/v1/contacts', contactRouter);
app.use('/api/v1/my', myTasksRouter);
app.use('/api/v1/unmatched-emails', unmatchedEmailsRouter);
app.use('/api/v1/accounts', accountRouter);

app.use(errorHandler);

export default app;
