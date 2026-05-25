const BASE = "/api"

export interface UserPreferences {
    userId: string
    defaults: {notificationType: string; channel: string; enabled: boolean}[]
    userOverrides: {notificationType: string; channel: string; enabled: boolean}[]
    quietHours: {
        userId: string
        startTime: string
        endTime: string
        timezone: string
        notificationType: string | null
    } | null
    globalPolicies: {
        notificationType: string
        channel: string
        region: string
        allowed: boolean
    }[]
}

export interface EvaluateResponse {
    decision: "allow" | "deny"
    reason: string
}

export async function getPreferences(userId: string): Promise<UserPreferences> {
    const res = await fetch(`${BASE}/users/${userId}/preferences`)
    if (!res.ok) throw new Error(await res.text())
    return res.json()
}

export async function updatePreferences(
    userId: string,
    body: {
        preferences?: {notificationType: string; channel: string; enabled: boolean}[]
        quietHours?: {startTime: string; endTime: string; timezone: string}
    }
): Promise<UserPreferences> {
    const res = await fetch(`${BASE}/users/${userId}/preferences`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(body)
    })
    if (!res.ok) throw new Error(await res.text())
    return res.json()
}

export async function evaluate(req: {
    userId: string
    notificationType: string
    channel: string
    region: string
    datetime: string
}): Promise<EvaluateResponse> {
    const res = await fetch(`${BASE}/evaluate`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(req)
    })
    if (!res.ok) throw new Error(await res.text())
    return res.json()
}
