import express, {Request, Response, NextFunction} from "express"
import {createRouter} from "./api/routes"
import {NotificationService} from "./domain/service"
import {Repository} from "./infra/repository"
import {logger} from "./logger"

export function createApp(repo: Repository) {
    const app = express()
    app.use(express.json())

    const service = new NotificationService(repo)
    const router = createRouter(service)

    app.use(router)

    app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
        logger.error({err}, "Unhandled error")
        res.status(500).json({error: "Internal server error"})
    })

    return app
}
