import {Router, Request, Response, NextFunction} from "express"
import {z} from "zod"
import {NotificationService} from "../domain/service"
import {
    NOTIFICATION_TYPES,
    CHANNELS,
    REGIONS
} from "../domain/types"

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
    (req: Request, res: Response, next: NextFunction) => {
        Promise.resolve(fn(req, res, next)).catch(next)
    }

export function createRouter(service: NotificationService): Router {
    const router = Router()

    router.get("/users/:id/preferences", asyncHandler(async (req: Request, res: Response) => {
        const {id} = req.params
        const prefs = await service.getEffectivePreferences(id)
        const userOverrides = prefs.userOverrides.map((p) => ({
            notificationType: p.notificationType,
            channel: p.channel,
            enabled: p.enabled
        }))
        res.json({
            userId: id,
            defaults: prefs.defaults,
            userOverrides,
            quietHours: prefs.quietHours,
            globalPolicies: prefs.globalPolicies
        })
    }))

    const updateSchema = z.object({
        preferences: z
            .array(
                z.object({
                    notificationType: z.enum(NOTIFICATION_TYPES),
                    channel: z.enum(CHANNELS),
                    enabled: z.boolean()
                })
            )
            .optional(),
        quietHours: z
            .object({
                startTime: z.string(),
                endTime: z.string(),
                timezone: z.string(),
                notificationType: z.enum(NOTIFICATION_TYPES).nullable().optional()
            })
            .optional()
    })

    router.post("/users/:id/preferences", asyncHandler(async (req: Request, res: Response) => {
        const {id} = req.params
        const parsed = updateSchema.safeParse(req.body)
        if (!parsed.success) {
            res.status(400).json({error: "Invalid request", details: parsed.error.flatten()})
            return
        }

        const {preferences, quietHours} = parsed.data

        if (preferences) {
            await service.updatePreferences(id, preferences)
        }

        if (quietHours) {
            await service.updateQuietHours(
                id,
                quietHours.startTime,
                quietHours.endTime,
                quietHours.timezone,
                quietHours.notificationType ?? null
            )
        }

        const prefs = await service.getEffectivePreferences(id)
        const userOverrides = prefs.userOverrides.map((p) => ({
            notificationType: p.notificationType,
            channel: p.channel,
            enabled: p.enabled
        }))
        res.json({
            userId: id,
            defaults: prefs.defaults,
            userOverrides,
            quietHours: prefs.quietHours,
            globalPolicies: prefs.globalPolicies
        })
    }))

    const evaluateSchema = z.object({
        userId: z.string().min(1),
        notificationType: z.enum(NOTIFICATION_TYPES),
        channel: z.enum(CHANNELS),
        region: z.enum(REGIONS),
        datetime: z.string().datetime()
    })

    router.post("/evaluate", asyncHandler(async (req: Request, res: Response) => {
        const parsed = evaluateSchema.safeParse(req.body)
        if (!parsed.success) {
            res.status(400).json({error: "Invalid request", details: parsed.error.flatten()})
            return
        }

        const result = await service.evaluate(parsed.data)
        res.json(result)
    }))

    return router
}
