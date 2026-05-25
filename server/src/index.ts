import "dotenv/config"
import {createApp} from "./app"
import {pool} from "./db/pool"
import {Repository} from "./infra/repository"
import {logger} from "./logger"

const PORT = parseInt(process.env.PORT ?? "3000", 10)

async function main() {
    const repo = new Repository(pool)
    const app = createApp(repo)

    app.listen(PORT, () => {
        logger.info(
            {port: PORT, env: process.env.NODE_ENV ?? "development"},
            `Server listening on port ${PORT} [${process.env.NODE_ENV ?? "development"}]`
        )
    })
}

main().catch((err) => {
    logger.error({err}, "Failed to start service")
    process.exit(1)
})
