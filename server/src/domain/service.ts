import {toZonedTime} from "date-fns-tz"
import {format} from "date-fns"
import {
    EvaluateRequest,
    EvaluateResponse,
    DefaultPreference,
    UserPreference,
    QuietHours,
    GlobalPolicy,
    NotificationType,
    Channel,
    CHANNEL_BY_TYPE
} from "./types"
import {Repository} from "../infra/repository"
import {logger} from "../logger"

export class NotificationService {
    constructor(private repo: Repository) {}

    async getEffectivePreferences(userId: string): Promise<{
        defaults: DefaultPreference[]
        userOverrides: UserPreference[]
        quietHours: QuietHours | null
        globalPolicies: GlobalPolicy[]
    }> {
        const [defaults, userOverrides, quietHours, globalPolicies] = await Promise.all([
            this.repo.getDefaultPreferences(),
            this.repo.getUserPreferences(userId),
            this.repo.getQuietHours(userId),
            this.repo.getGlobalPolicies()
        ])
        return {defaults, userOverrides, quietHours, globalPolicies}
    }

    async evaluate(req: EvaluateRequest): Promise<EvaluateResponse> {
        const {defaults, userOverrides, quietHours, globalPolicies} =
            await this.getEffectivePreferences(req.userId)

        const result = this.evaluateInternal(
            req,
            defaults,
            userOverrides,
            quietHours,
            globalPolicies
        )
        logger.info(
            {
                userId: req.userId,
                notificationType: req.notificationType,
                channel: req.channel,
                region: req.region,
                decision: result.decision,
                reason: result.reason
            },
            `${req.userId} | ${req.notificationType}:${req.channel} in ${req.region} → ${result.decision} (${result.reason})`
        )
        return result
    }

    evaluateInternal(
        req: EvaluateRequest,
        defaults: DefaultPreference[],
        userOverrides: UserPreference[],
        quietHours: QuietHours | null,
        globalPolicies: GlobalPolicy[]
    ): EvaluateResponse {
        const type = req.notificationType
        const channel = req.channel
        const region = req.region

        const expectedChannel = CHANNEL_BY_TYPE[type]
        if (expectedChannel !== channel) {
            return {decision: "deny", reason: "channel_mismatch"}
        }

        const globalPolicy = globalPolicies.find(
            (p) => p.notificationType === type && p.channel === channel && p.region === region
        )
        if (globalPolicy && !globalPolicy.allowed) {
            return {decision: "deny", reason: "blocked_by_global_policy"}
        }

        const userPref = userOverrides.find(
            (p) => p.notificationType === type && p.channel === channel
        )

        if (quietHours) {
            const isMarketing = type.startsWith("marketing_")
            if (isMarketing) {
                const appliesToType =
                    !quietHours.notificationType || quietHours.notificationType === type
                if (appliesToType) {
                    const blocked = this.isInQuietHours(req.datetime, quietHours)
                    if (blocked) {
                        return {decision: "deny", reason: "blocked_by_quiet_hours"}
                    }
                }
            }
        }

        if (userPref) {
            if (!userPref.enabled) {
                return {decision: "deny", reason: "disabled_by_user"}
            }
        } else {
            const defaultPref = defaults.find(
                (p) => p.notificationType === type && p.channel === channel
            )
            if (defaultPref && !defaultPref.enabled) {
                return {decision: "deny", reason: "disabled_by_default"}
            }
        }

        return {decision: "allow", reason: "allowed"}
    }

    async updatePreferences(
        userId: string,
        prefs: {notificationType: NotificationType; channel: Channel; enabled: boolean}[]
    ): Promise<void> {
        for (const p of prefs) {
            await this.repo.upsertUserPreference(userId, p.notificationType, p.channel, p.enabled)
            logger.info(
                {
                    userId,
                    notificationType: p.notificationType,
                    channel: p.channel,
                    enabled: p.enabled
                },
                `${userId} | ${p.notificationType}:${p.channel} → ${p.enabled ? "enabled" : "disabled"}`
            )
        }
    }

    async updateQuietHours(
        userId: string,
        startTime: string,
        endTime: string,
        timezone: string,
        notificationType?: NotificationType | null
    ): Promise<void> {
        await this.repo.upsertQuietHours(userId, startTime, endTime, timezone, notificationType)
        logger.info(
            {userId, startTime, endTime, timezone, notificationType},
            `${userId} | quiet hours ${startTime}–${endTime} (${timezone})`
        )
    }

    private isInQuietHours(datetime: string, quietHours: QuietHours): boolean {
        try {
            const userDate = toZonedTime(new Date(datetime), quietHours.timezone)
            const userTime = format(userDate, "HH:mm")

            const start = quietHours.startTime.slice(0, 5)
            const end = quietHours.endTime.slice(0, 5)

            if (start < end) {
                return userTime >= start && userTime < end
            } else {
                return userTime >= start || userTime < end
            }
        } catch {
            return false
        }
    }
}
