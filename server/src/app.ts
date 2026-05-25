import express, {Request, Response, NextFunction} from "express"
import crypto from "crypto"
import {createRouter} from "./api/routes"
import {NotificationService} from "./domain/service"
import {Repository} from "./infra/repository"
import {logger} from "./logger"

export function createApp(repo: Repository) {
    const app = express()

    app.use((req: Request, res: Response, next: NextFunction) => {
        const requestId = (req.headers["x-request-id"] as string) || crypto.randomUUID()
        res.locals.requestId = requestId
        res.setHeader("X-Request-Id", requestId)
        next()
    })

    app.use((req: Request, res: Response, next: NextFunction) => {
        const start = Date.now()
        res.on("finish", () => {
            const duration = Date.now() - start
            logger.info(
                {
                    requestId: res.locals.requestId,
                    method: req.method,
                    url: req.originalUrl,
                    status: res.statusCode,
                    duration
                },
                `${req.method} ${req.originalUrl} → ${res.statusCode} (${duration}ms)`
            )
        })
        next()
    })

    app.use(express.json())

    const service = new NotificationService(repo)
    const router = createRouter(service)

    app.use(router)

    app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
        logger.error(
            {err, requestId: res.locals.requestId},
            "Unhandled error"
        )
        res.status(500).json({error: "Internal server error"})
    })

    return app
}
