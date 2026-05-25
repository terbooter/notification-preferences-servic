export const NOTIFICATION_TYPES = [
    "marketing_email",
    "marketing_sms",
    "marketing_push",
    "transactional_email",
    "transactional_sms",
    "transactional_push"
] as const

export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export const CHANNELS = ["email", "sms", "push"] as const
export type Channel = (typeof CHANNELS)[number]

export const REGIONS = ["US", "EU", "APAC"] as const
export type Region = (typeof REGIONS)[number]

export const DECISIONS = ["allow", "deny"] as const
export type Decision = (typeof DECISIONS)[number]

export const CHANNEL_BY_TYPE: Record<NotificationType, Channel> = {
    marketing_email: "email",
    marketing_sms: "sms",
    marketing_push: "push",
    transactional_email: "email",
    transactional_sms: "sms",
    transactional_push: "push"
}

export interface DefaultPreference {
    notificationType: NotificationType
    channel: Channel
    enabled: boolean
}

export interface UserPreference {
    userId: string
    notificationType: NotificationType
    channel: Channel
    enabled: boolean
}

export interface QuietHours {
    userId: string
    startTime: string
    endTime: string
    timezone: string
    notificationType?: NotificationType | null
}

export interface GlobalPolicy {
    notificationType: NotificationType
    channel: Channel
    region: Region
    allowed: boolean
}

export interface EvaluateRequest {
    userId: string
    notificationType: NotificationType
    channel: Channel
    region: Region
    datetime: string
}

export interface EvaluateResponse {
    decision: Decision
    reason: string
}

export interface UpdatePreferencesRequest {
    preferences?: {
        notificationType: NotificationType
        channel: Channel
        enabled: boolean
    }[]
    quietHours?: {
        startTime: string
        endTime: string
        timezone: string
        notificationType?: NotificationType | null
    }
}
