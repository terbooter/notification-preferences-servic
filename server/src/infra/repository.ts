import {Pool} from "pg"
import {
    DefaultPreference,
    UserPreference,
    QuietHours,
    GlobalPolicy,
    NotificationType,
    Channel,
    Region
} from "../domain/types"

export class Repository {
    constructor(private pool: Pool) {}

    async getDefaultPreferences(): Promise<DefaultPreference[]> {
        const result = await this.pool.query(
            "SELECT notification_type, channel, enabled FROM default_preferences ORDER BY notification_type"
        )
        return result.rows.map((r) => ({
            notificationType: r.notification_type as NotificationType,
            channel: r.channel as Channel,
            enabled: r.enabled
        }))
    }

    async getUserPreferences(userId: string): Promise<UserPreference[]> {
        const result = await this.pool.query(
            "SELECT user_id, notification_type, channel, enabled FROM user_preferences WHERE user_id = $1",
            [userId]
        )
        return result.rows.map((r) => ({
            userId: r.user_id,
            notificationType: r.notification_type as NotificationType,
            channel: r.channel as Channel,
            enabled: r.enabled
        }))
    }

    async upsertUserPreference(
        userId: string,
        notificationType: NotificationType,
        channel: Channel,
        enabled: boolean
    ): Promise<void> {
        await this.pool.query(
            `INSERT INTO user_preferences (user_id, notification_type, channel, enabled)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, notification_type, channel)
       DO UPDATE SET enabled = $4, updated_at = NOW()`,
            [userId, notificationType, channel, enabled]
        )
    }

    async getQuietHours(userId: string): Promise<QuietHours | null> {
        const result = await this.pool.query(
            `SELECT user_id, start_time, end_time, timezone, notification_type
       FROM user_quiet_hours WHERE user_id = $1
       ORDER BY notification_type NULLS LAST
       LIMIT 1`,
            [userId]
        )
        if (result.rows.length === 0) return null
        const r = result.rows[0]
        return {
            userId: r.user_id,
            startTime: r.start_time,
            endTime: r.end_time,
            timezone: r.timezone,
            notificationType: r.notification_type as NotificationType | null
        }
    }

    async upsertQuietHours(
        userId: string,
        startTime: string,
        endTime: string,
        timezone: string,
        notificationType?: NotificationType | null
    ): Promise<void> {
        await this.pool.query(
            `INSERT INTO user_quiet_hours (user_id, start_time, end_time, timezone, notification_type)
       VALUES ($1, $2::time, $3::time, $4, $5)
       ON CONFLICT (user_id, COALESCE(notification_type, '__NULL__'))
       DO UPDATE SET start_time = $2::time, end_time = $3::time, timezone = $4, updated_at = NOW()`,
            [userId, startTime, endTime, timezone, notificationType ?? null]
        )
    }

    async getGlobalPolicies(): Promise<GlobalPolicy[]> {
        const result = await this.pool.query(
            "SELECT notification_type, channel, region, allowed FROM global_policies"
        )
        return result.rows.map((r) => ({
            notificationType: r.notification_type as NotificationType,
            channel: r.channel as Channel,
            region: r.region as Region,
            allowed: r.allowed
        }))
    }

    async getGlobalPolicy(
        notificationType: NotificationType,
        channel: Channel,
        region: Region
    ): Promise<GlobalPolicy | null> {
        const result = await this.pool.query(
            "SELECT notification_type, channel, region, allowed FROM global_policies WHERE notification_type = $1 AND channel = $2 AND region = $3",
            [notificationType, channel, region]
        )
        if (result.rows.length === 0) return null
        const r = result.rows[0]
        return {
            notificationType: r.notification_type as NotificationType,
            channel: r.channel as Channel,
            region: r.region as Region,
            allowed: r.allowed
        }
    }

    async clearUserPreferences(userId: string): Promise<void> {
        await this.pool.query("DELETE FROM user_preferences WHERE user_id = $1", [userId])
    }

    async clearQuietHours(userId: string): Promise<void> {
        await this.pool.query("DELETE FROM user_quiet_hours WHERE user_id = $1", [userId])
    }
}

export class InMemoryRepository extends Repository {
    private defaults: DefaultPreference[] = []
    private userPrefs: Map<string, UserPreference[]> = new Map()
    private quietHours: Map<string, QuietHours> = new Map()
    private policies: GlobalPolicy[] = []

    constructor() {
        super({} as Pool)
    }

    setDefaultPreferences(prefs: DefaultPreference[]): void {
        this.defaults = prefs
    }

    async getDefaultPreferences(): Promise<DefaultPreference[]> {
        return this.defaults
    }

    async getUserPreferences(userId: string): Promise<UserPreference[]> {
        return this.userPrefs.get(userId) ?? []
    }

    async upsertUserPreference(
        userId: string,
        notificationType: NotificationType,
        channel: Channel,
        enabled: boolean
    ): Promise<void> {
        const prefs = this.userPrefs.get(userId) ?? []
        const idx = prefs.findIndex(
            (p) => p.notificationType === notificationType && p.channel === channel
        )
        if (idx >= 0) {
            prefs[idx] = {...prefs[idx], enabled}
        } else {
            prefs.push({userId, notificationType, channel, enabled})
        }
        this.userPrefs.set(userId, prefs)
    }

    async getQuietHours(userId: string): Promise<QuietHours | null> {
        return this.quietHours.get(userId) ?? null
    }

    async upsertQuietHours(
        userId: string,
        startTime: string,
        endTime: string,
        timezone: string,
        notificationType?: NotificationType | null
    ): Promise<void> {
        this.quietHours.set(userId, {
            userId,
            startTime,
            endTime,
            timezone,
            notificationType: notificationType ?? null
        })
    }

    async getGlobalPolicies(): Promise<GlobalPolicy[]> {
        return this.policies
    }

    setGlobalPolicies(policies: GlobalPolicy[]): void {
        this.policies = policies
    }

    async getGlobalPolicy(
        notificationType: NotificationType,
        channel: Channel,
        region: Region
    ): Promise<GlobalPolicy | null> {
        return (
            this.policies.find(
                (p) =>
                    p.notificationType === notificationType &&
                    p.channel === channel &&
                    p.region === region
            ) ?? null
        )
    }

    async clearUserPreferences(userId: string): Promise<void> {
        this.userPrefs.delete(userId)
    }

    async clearQuietHours(userId: string): Promise<void> {
        this.quietHours.delete(userId)
    }
}
