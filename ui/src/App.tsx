import React, {useState} from "react"
import {getPreferences, updatePreferences, evaluate, UserPreferences, EvaluateResponse} from "./api"

const ALL_TYPES = [
    "marketing_email",
    "marketing_sms",
    "marketing_push",
    "transactional_email",
    "transactional_sms",
    "transactional_push"
] as const

const REGIONS = ["US", "EU", "APAC"] as const

function typeLabel(t: string) {
    return t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

function typeChannel(t: string) {
    return t.includes("email") ? "email" : t.includes("sms") ? "sms" : "push"
}

function uuid() {
    return crypto.randomUUID()
}

const styles = {
    container: {
        maxWidth: 820,
        margin: "0 auto",
        padding: "32px 24px",
        fontFamily: "system-ui, -apple-system, sans-serif",
        color: "#1a1a1a",
        lineHeight: 1.5
    },
    header: {
        marginBottom: 32,
        paddingBottom: 16,
        borderBottom: "2px solid #e5e7eb"
    },
    title: {fontSize: 24, fontWeight: 700, margin: 0},
    subtitle: {fontSize: 14, color: "#6b7280", marginTop: 4},
    tabs: {
        display: "flex",
        gap: 0,
        marginBottom: 24,
        borderBottom: "2px solid #e5e7eb"
    },
    tab: (active: boolean) => ({
        padding: "10px 20px",
        cursor: "pointer",
        fontSize: 14,
        fontWeight: 500,
        border: "none",
        background: active ? "#2563eb" : "transparent",
        color: active ? "#fff" : "#6b7280",
        borderRadius: "6px 6px 0 0"
    }),
    section: {
        marginBottom: 28,
        padding: 20,
        background: "#f9fafb",
        borderRadius: 8,
        border: "1px solid #e5e7eb"
    },
    sectionTitle: {fontSize: 16, fontWeight: 600, margin: "0 0 4px 0"},
    sectionDesc: {fontSize: 13, color: "#6b7280", margin: "0 0 16px 0"},
    label: {fontSize: 13, fontWeight: 500, color: "#374151"},
    input: {
        padding: "8px 10px",
        border: "1px solid #d1d5db",
        borderRadius: 4,
        fontSize: 14,
        outline: "none"
    },
    select: {
        padding: "8px 10px",
        border: "1px solid #d1d5db",
        borderRadius: 4,
        fontSize: 14,
        background: "#fff",
        outline: "none"
    },
    btn: {
        padding: "8px 16px",
        borderRadius: 4,
        border: "none",
        fontSize: 14,
        fontWeight: 500,
        cursor: "pointer",
        background: "#2563eb",
        color: "#fff"
    },
    btnSecondary: {
        padding: "8px 16px",
        borderRadius: 4,
        border: "1px solid #d1d5db",
        fontSize: 14,
        cursor: "pointer",
        background: "#fff",
        color: "#374151"
    },
    error: {
        padding: "10px 14px",
        background: "#fef2f2",
        color: "#dc2626",
        borderRadius: 6,
        fontSize: 14,
        marginBottom: 16,
        border: "1px solid #fecaca"
    },
    table: {
        width: "100%",
        borderCollapse: "collapse" as const,
        fontSize: 14
    },
    th: {
        padding: "8px 10px",
        textAlign: "left" as const,
        borderBottom: "2px solid #e5e7eb",
        fontWeight: 600,
        color: "#374151",
        fontSize: 13
    },
    td: {padding: "8px 10px", borderBottom: "1px solid #f3f4f6"},
    tag: (color: string) => ({
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: 4,
        fontSize: 12,
        fontWeight: 500,
        background: color === "blue" ? "#eff6ff" : "#f3f4f6",
        color: color === "blue" ? "#2563eb" : "#6b7280"
    }),
    badge: (decision: string) => ({
        display: "inline-block",
        padding: "6px 14px",
        borderRadius: 6,
        fontWeight: 600,
        fontSize: 14,
        background: decision === "allow" ? "#ecfdf5" : "#fef2f2",
        color: decision === "allow" ? "#059669" : "#dc2626",
        border: `1px solid ${decision === "allow" ? "#a7f3d0" : "#fecaca"}`
    }),
    logBox: {
        background: "#1e1e2e",
        color: "#cdd6f4",
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        fontSize: 12,
        padding: 12,
        borderRadius: 6,
        marginTop: 8,
        whiteSpace: "pre-wrap" as const,
        maxHeight: 300,
        overflow: "auto",
        lineHeight: 1.6
    }
}

function PreferencesPanel({
    userId,
    prefs,
    onUserIdChange,
    onLoad,
    error,
    toggles,
    onToggle,
    quietStart,
    quietEnd,
    quietTz,
    onQuietStartChange,
    onQuietEndChange,
    onQuietTzChange,
    onSaveQuietHours,
    evalType,
    evalChannel,
    evalRegion,
    evalDatetime,
    onEvalTypeChange,
    onEvalChannelChange,
    onEvalRegionChange,
    onEvalDatetimeChange,
    onEvaluate,
    evalResult
}: {
    userId: string
    prefs: UserPreferences | null
    onUserIdChange: (v: string) => void
    onLoad: () => void
    error: string
    toggles: Record<string, boolean>
    onToggle: (key: string, value: boolean) => void
    quietStart: string
    quietEnd: string
    quietTz: string
    onQuietStartChange: (v: string) => void
    onQuietEndChange: (v: string) => void
    onQuietTzChange: (v: string) => void
    onSaveQuietHours: () => void
    evalType: string
    evalChannel: string
    evalRegion: string
    evalDatetime: string
    onEvalTypeChange: (v: string) => void
    onEvalChannelChange: (v: string) => void
    onEvalRegionChange: (v: string) => void
    onEvalDatetimeChange: (v: string) => void
    onEvaluate: () => void
    evalResult: EvaluateResponse | null
}) {
    const reasonMap: Record<string, string> = {
        allowed: "Notification can be sent",
        disabled_by_default: "This notification type is disabled by default",
        disabled_by_user: "User has disabled this notification type",
        blocked_by_global_policy: "Blocked by global policy (region restriction)",
        blocked_by_quiet_hours:
            "Blocked by quiet hours — current time is in the user's quiet period"
    }

    return (
        <>
            <div
                style={{
                    ...styles.section,
                    background: "#fff",
                    border: "1px solid #d1d5db"
                }}
            >
                <div style={{display: "flex", gap: 10, alignItems: "center"}}>
                    <input
                        value={userId}
                        onChange={(e) => onUserIdChange(e.target.value)}
                        placeholder="User ID (UUID)"
                        style={{...styles.input, flex: 1}}
                    />
                    <button onClick={onLoad} style={styles.btn}>
                        Load Preferences
                    </button>
                </div>
                <p style={{...styles.sectionDesc, margin: "8px 0 0 0"}}>
                    Enter a user ID and click Load to fetch current preferences from the server.
                </p>
            </div>

            {error && <div style={styles.error}>{error}</div>}

            {prefs && (
                <>
                    <div style={styles.section}>
                        <h2 style={styles.sectionTitle}>Notification Toggles</h2>
                        <p style={styles.sectionDesc}>
                            Enable or disable specific notification types for this user. Changes are
                            saved immediately.
                        </p>
                        <table style={styles.table}>
                            <thead>
                                <tr>
                                    <th style={styles.th}>Notification Type</th>
                                    <th style={styles.th}>Channel</th>
                                    <th style={styles.th}>Enabled</th>
                                    <th style={styles.th}>Source</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ALL_TYPES.map((t) => {
                                    const override = prefs.userOverrides.find(
                                        (o) => o.notificationType === t
                                    )
                                    const enabled = toggles[t] ?? false
                                    const source = override ? "user" : "default"
                                    return (
                                        <tr key={t}>
                                            <td style={styles.td}>{typeLabel(t)}</td>
                                            <td style={styles.td}>{typeChannel(t)}</td>
                                            <td style={styles.td}>
                                                <input
                                                    type="checkbox"
                                                    checked={enabled}
                                                    onChange={(e) => onToggle(t, e.target.checked)}
                                                    style={{
                                                        cursor: "pointer",
                                                        width: 18,
                                                        height: 18
                                                    }}
                                                />
                                            </td>
                                            <td style={styles.td}>
                                                <span
                                                    style={styles.tag(
                                                        source === "user" ? "blue" : "gray"
                                                    )}
                                                >
                                                    {source === "user"
                                                        ? "User override"
                                                        : "Default"}
                                                </span>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>

                    <div style={styles.section}>
                        <h2 style={styles.sectionTitle}>Quiet Hours</h2>
                        <p style={styles.sectionDesc}>
                            Set a time window during which marketing notifications are blocked.
                            Transactional notifications are not affected. The time zone is used to
                            convert the user's local time to UTC.
                        </p>
                        <div
                            style={{
                                display: "flex",
                                gap: 12,
                                alignItems: "end",
                                flexWrap: "wrap"
                            }}
                        >
                            <div>
                                <div style={styles.label}>From</div>
                                <input
                                    type="time"
                                    value={quietStart}
                                    onChange={(e) => onQuietStartChange(e.target.value)}
                                    style={styles.input}
                                />
                            </div>
                            <div>
                                <div style={styles.label}>To</div>
                                <input
                                    type="time"
                                    value={quietEnd}
                                    onChange={(e) => onQuietEndChange(e.target.value)}
                                    style={styles.input}
                                />
                            </div>
                            <div>
                                <div style={styles.label}>Time zone</div>
                                <input
                                    value={quietTz}
                                    onChange={(e) => onQuietTzChange(e.target.value)}
                                    style={styles.input}
                                    placeholder="e.g. Europe/Berlin"
                                />
                            </div>
                            <button onClick={onSaveQuietHours} style={styles.btnSecondary}>
                                Save
                            </button>
                        </div>
                        {prefs.quietHours && (
                            <p
                                style={{
                                    margin: "12px 0 0 0",
                                    fontSize: 13,
                                    color: "#2563eb",
                                    background: "#eff6ff",
                                    padding: "8px 12px",
                                    borderRadius: 4
                                }}
                            >
                                Active quiet hours: {prefs.quietHours.startTime} –{" "}
                                {prefs.quietHours.endTime} ({prefs.quietHours.timezone})
                            </p>
                        )}
                    </div>

                    <div style={styles.section}>
                        <h2 style={styles.sectionTitle}>Global Policies</h2>
                        <p style={styles.sectionDesc}>
                            Region-based restrictions applied to all users. These override
                            individual preferences.
                        </p>
                        {prefs.globalPolicies.length === 0 ? (
                            <p style={{fontSize: 14, color: "#9ca3af"}}>
                                No global policies configured.
                            </p>
                        ) : (
                            <table style={styles.table}>
                                <thead>
                                    <tr>
                                        <th style={styles.th}>Notification Type</th>
                                        <th style={styles.th}>Channel</th>
                                        <th style={styles.th}>Region</th>
                                        <th style={styles.th}>Allowed</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {prefs.globalPolicies.map((p, i) => (
                                        <tr key={i}>
                                            <td style={styles.td}>
                                                {typeLabel(p.notificationType)}
                                            </td>
                                            <td style={styles.td}>{p.channel}</td>
                                            <td style={styles.td}>{p.region}</td>
                                            <td style={styles.td}>
                                                <span
                                                    style={styles.tag(p.allowed ? "blue" : "gray")}
                                                >
                                                    {p.allowed ? "Yes" : "No"}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>

                    <div style={styles.section}>
                        <h2 style={styles.sectionTitle}>Evaluate Notification</h2>
                        <p style={styles.sectionDesc}>
                            Check whether a specific notification can be delivered. The service
                            evaluates rules in order: channel match, global policy, quiet hours,
                            user preference, default.
                        </p>
                        <div
                            style={{
                                display: "flex",
                                gap: 10,
                                flexWrap: "wrap",
                                alignItems: "end"
                            }}
                        >
                            <div>
                                <div style={styles.label}>Type</div>
                                <select
                                    value={evalType}
                                    onChange={(e) => onEvalTypeChange(e.target.value)}
                                    style={styles.select}
                                >
                                    {ALL_TYPES.map((t) => (
                                        <option key={t} value={t}>
                                            {typeLabel(t)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <div style={styles.label}>Channel</div>
                                <select
                                    value={evalChannel}
                                    onChange={(e) => onEvalChannelChange(e.target.value)}
                                    style={styles.select}
                                >
                                    {["email", "sms", "push"].map((c) => (
                                        <option key={c} value={c}>
                                            {c}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <div style={styles.label}>Region</div>
                                <select
                                    value={evalRegion}
                                    onChange={(e) => onEvalRegionChange(e.target.value)}
                                    style={styles.select}
                                >
                                    {REGIONS.map((r) => (
                                        <option key={r} value={r}>
                                            {r}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <div style={styles.label}>Date/Time (ISO)</div>
                                <input
                                    value={evalDatetime}
                                    onChange={(e) => onEvalDatetimeChange(e.target.value)}
                                    style={{...styles.input, width: 220}}
                                />
                            </div>
                            <button onClick={onEvaluate} style={styles.btn}>
                                Evaluate
                            </button>
                        </div>
                        {evalResult && (
                            <div
                                style={{
                                    marginTop: 16,
                                    padding: 16,
                                    borderRadius: 6,
                                    background:
                                        evalResult.decision === "allow" ? "#f0fdf4" : "#fef2f2",
                                    border: `1px solid ${
                                        evalResult.decision === "allow" ? "#bbf7d0" : "#fecaca"
                                    }`
                                }}
                            >
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 12,
                                        marginBottom: 4
                                    }}
                                >
                                    <span style={styles.badge(evalResult.decision)}>
                                        {evalResult.decision.toUpperCase()}
                                    </span>
                                    <span style={{fontSize: 14, color: "#374151"}}>
                                        {reasonMap[evalResult.reason] ?? evalResult.reason}
                                    </span>
                                </div>
                                <div
                                    style={{
                                        marginTop: 8,
                                        fontSize: 12,
                                        color: "#9ca3af",
                                        display: "flex",
                                        gap: 16,
                                        flexWrap: "wrap"
                                    }}
                                >
                                    <span>
                                        Type: <strong>{typeLabel(evalType)}</strong>
                                    </span>
                                    <span>
                                        Channel: <strong>{evalChannel}</strong>
                                    </span>
                                    <span>
                                        Region: <strong>{evalRegion}</strong>
                                    </span>
                                    <span>
                                        Time: <strong>{evalDatetime}</strong>
                                    </span>
                                    <span>
                                        User: <strong>{userId}</strong>
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    <div
                        style={{
                            fontSize: 12,
                            color: "#9ca3af",
                            textAlign: "center",
                            padding: "16px 0"
                        }}
                    >
                        Notification Preferences Service &middot; Evaluation chain:
                        Channel&nbsp;match → Global&nbsp;policy → Quiet&nbsp;hours →
                        User&nbsp;preference → Default
                    </div>
                </>
            )}
        </>
    )
}

type ScenarioFormProps = {
    title: string
    desc: string
    running: boolean
    onRun: () => void
    children: React.ReactNode
}

function ScenarioForm({title, desc, running, onRun, children}: ScenarioFormProps) {
    return (
        <div
            style={{
                ...styles.section,
                padding: 16,
                marginBottom: 12
            }}
        >
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "start",
                    marginBottom: 12
                }}
            >
                <div>
                    <h3 style={{margin: 0, fontSize: 15, fontWeight: 600}}>{title}</h3>
                    <p style={{margin: "2px 0 0 0", fontSize: 12, color: "#6b7280"}}>{desc}</p>
                </div>
                <button
                    onClick={onRun}
                    disabled={running}
                    style={{
                        ...styles.btn,
                        padding: "6px 14px",
                        fontSize: 13,
                        opacity: running ? 0.6 : 1
                    }}
                >
                    {running ? "Running..." : "Run"}
                </button>
            </div>
            <div style={{display: "flex", flexDirection: "column", gap: 8}}>{children}</div>
        </div>
    )
}

type FieldProps = {
    label: string
    value: string
    onChange: (v: string) => void
    width?: string | number
    type?: string
    options?: readonly string[]
}

function Field({label, value, onChange, width, type, options}: FieldProps) {
    const id = label.replace(/\s+/g, "-")
    return (
        <div>
            <label htmlFor={id} style={styles.label}>
                {label}
            </label>
            {options ? (
                <select
                    id={id}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    style={{...styles.select, width: width ?? "100%"}}
                >
                    {options.map((o) => (
                        <option key={o} value={o}>
                            {o}
                        </option>
                    ))}
                </select>
            ) : (
                <input
                    id={id}
                    type={type ?? "text"}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    style={{...styles.input, width: width ?? "100%"}}
                />
            )}
        </div>
    )
}

const S1_MARKETING = "marketing_email"
const S1_TRANSACTIONAL = "transactional_email"

const S2_TYPE = "marketing_email"
const S2_CHANNEL = "email"

const S3_TYPE = "marketing_push"
const S3_CHANNEL = "push"

const S4_TYPE = "marketing_sms"
const S4_CHANNEL = "sms"

const S5_TYPE = "marketing_email"
const S5_CHANNEL = "email"

function DebugPanel() {
    const [logs, setLogs] = useState<string[]>([])
    const [running, setRunning] = useState<string | null>(null)

    const [s1UserId, setS1UserId] = useState("user-1")
    const [s1MarketingType, setS1MarketingType] = useState(S1_MARKETING)
    const [s1TransactionalType, setS1TransactionalType] = useState(S1_TRANSACTIONAL)

    const [s2UserId, setS2UserId] = useState("user-1")
    const [s2Type, setS2Type] = useState(S2_TYPE)
    const [s2Channel, setS2Channel] = useState(S2_CHANNEL)
    const [s2Enabled, setS2Enabled] = useState("false")

    const [s3UserId, setS3UserId] = useState("user-1")
    const [s3Type, setS3Type] = useState(S3_TYPE)
    const [s3Channel, setS3Channel] = useState(S3_CHANNEL)
    const [s3Start, setS3Start] = useState("22:00")
    const [s3End, setS3End] = useState("08:00")
    const [s3Tz, setS3Tz] = useState("Europe/Berlin")
    const [s3DuringDt, setS3DuringDt] = useState("2026-05-21T23:00:00Z")
    const [s3OutsideDt, setS3OutsideDt] = useState("2026-05-21T10:00:00Z")
    const [s3TrxDt, setS3TrxDt] = useState("2026-05-21T23:00:00Z")

    const [s4UserId, setS4UserId] = useState("user-1")
    const [s4Type, setS4Type] = useState(S4_TYPE)
    const [s4Channel, setS4Channel] = useState(S4_CHANNEL)
    const [s4RegionEU, setS4RegionEU] = useState("EU")
    const [s4RegionUS, setS4RegionUS] = useState("US")

    const [s5UserId, setS5UserId] = useState("user-1")
    const [s5Type, setS5Type] = useState(S5_TYPE)
    const [s5Channel, setS5Channel] = useState(S5_CHANNEL)

    function log(...args: unknown[]) {
        const line = args
            .map((a) => (typeof a === "object" ? JSON.stringify(a, null, 2) : String(a)))
            .join(" ")
        setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${line}`])
    }

    function logRequest(method: string, url: string, body?: unknown) {
        log(`\n── ${method} ${url}`)
        if (body !== undefined) {
            log(`   Request body: ${JSON.stringify(body, null, 4)}`)
        }
    }

    function logResponse(status: number, body: unknown) {
        log(`   Response ${status}: ${JSON.stringify(body, null, 4)}`)
    }

    function clearLogs() {
        setLogs([])
    }

    async function apiGet<T>(url: string): Promise<T> {
        logRequest("GET", url)
        const res = await fetch(url)
        const body = await res.json()
        logResponse(res.status, body)
        if (!res.ok) throw new Error(body.error ?? JSON.stringify(body))
        return body as T
    }

    async function apiPost<T>(url: string, data: unknown): Promise<T> {
        logRequest("POST", url, data)
        const res = await fetch(url, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(data)
        })
        const body = await res.json()
        logResponse(res.status, body)
        if (!res.ok) throw new Error(body.error ?? JSON.stringify(body))
        return body as T
    }

    const BASE = "/api"

    async function runScenario1() {
        const id = "scenario-1"
        setRunning(id)
        setLogs([])
        try {
            const userId = s1UserId || uuid()
            log("=== Scenario 1: New user and defaults ===\n")
            log(`User ID: ${userId}`)

            const prefs = await apiGet<any>(`${BASE}/users/${userId}/preferences`)

            const marketing = prefs.defaults.find(
                (d: any) => d.notificationType === s1MarketingType
            )
            const transactional = prefs.defaults.find(
                (d: any) => d.notificationType === s1TransactionalType
            )

            log(
                `\n✓ ${s1MarketingType} default: ${marketing?.enabled ? "ON" : "OFF"} ${
                    marketing?.enabled === false ? "passed" : "FAILED"
                }`
            )
            log(
                `✓ ${s1TransactionalType} default: ${transactional?.enabled ? "ON" : "OFF"} ${
                    transactional?.enabled === true ? "passed" : "FAILED"
                }`
            )

            const evalMrkt = await apiPost<any>(`${BASE}/evaluate`, {
                userId,
                notificationType: s1MarketingType,
                channel: "email",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            const mrktPass =
                evalMrkt.decision === "deny" && evalMrkt.reason === "disabled_by_default"
            log(
                `✓ Evaluate ${s1MarketingType} → ${evalMrkt.decision} (${evalMrkt.reason}) ${mrktPass ? "passed" : "FAILED"}`
            )

            const evalTrx = await apiPost<any>(`${BASE}/evaluate`, {
                userId,
                notificationType: s1TransactionalType,
                channel: "email",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            const trxPass = evalTrx.decision === "allow"
            log(
                `✓ Evaluate ${s1TransactionalType} → ${evalTrx.decision} (${evalTrx.reason}) ${trxPass ? "passed" : "FAILED"}`
            )
        } catch (e: any) {
            log("ERROR: " + e.message)
        }
        setRunning(null)
    }

    async function runScenario2() {
        const id = "scenario-2"
        setRunning(id)
        setLogs([])
        try {
            const userId = s2UserId || uuid()
            log("=== Scenario 2: Change user preferences ===\n")
            log(`User ID: ${userId}`)

            const enabled = s2Enabled === "true"
            const prefs1 = await apiPost<any>(`${BASE}/users/${userId}/preferences`, {
                preferences: [{notificationType: s2Type, channel: s2Channel, enabled}]
            })
            const hasOverride = prefs1.userOverrides.some(
                (o: any) =>
                    o.notificationType === s2Type &&
                    o.channel === s2Channel &&
                    o.enabled === enabled
            )
            log(
                `\n✓ ${s2Type} → ${enabled ? "enabled" : "disabled"} in overrides: ${hasOverride ? "passed" : "FAILED"}`
            )

            const evalChanged = await apiPost<any>(`${BASE}/evaluate`, {
                userId,
                notificationType: s2Type,
                channel: s2Channel,
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            const expected = enabled ? "allow" : "deny"
            const passChanged = evalChanged.decision === expected
            log(
                `✓ Evaluate ${s2Type} → ${evalChanged.decision} (${evalChanged.reason}) ${passChanged ? "passed" : "FAILED"}`
            )

            const evalTransactional = await apiPost<any>(`${BASE}/evaluate`, {
                userId,
                notificationType: "transactional_email",
                channel: "email",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            const trxPass = evalTransactional.decision === "allow"
            log(
                `✓ Evaluate transactional_email → ${evalTransactional.decision} (${evalTransactional.reason}) ${trxPass ? "passed" : "FAILED"}`
            )
        } catch (e: any) {
            log("ERROR: " + e.message)
        }
        setRunning(null)
    }

    async function runScenario3() {
        const id = "scenario-3"
        setRunning(id)
        setLogs([])
        try {
            const userId = s3UserId || uuid()
            log("=== Scenario 3: Quiet hours ===\n")
            log(`User ID: ${userId}`)

            await apiPost<any>(`${BASE}/users/${userId}/preferences`, {
                preferences: [{notificationType: s3Type, channel: s3Channel, enabled: true}],
                quietHours: {startTime: s3Start, endTime: s3End, timezone: s3Tz}
            })

            const duringQh = await apiPost<any>(`${BASE}/evaluate`, {
                userId,
                notificationType: s3Type,
                channel: s3Channel,
                region: "US",
                datetime: s3DuringDt
            })
            const pass1 =
                duringQh.decision === "deny" && duringQh.reason === "blocked_by_quiet_hours"
            log(
                `\n✓ ${s3Type} at ${s3DuringDt} → ${duringQh.decision} (${duringQh.reason}) ${pass1 ? "passed" : "FAILED"}`
            )

            const outsideQh = await apiPost<any>(`${BASE}/evaluate`, {
                userId,
                notificationType: s3Type,
                channel: s3Channel,
                region: "US",
                datetime: s3OutsideDt
            })
            const pass2 = outsideQh.decision === "allow"
            log(
                `✓ ${s3Type} at ${s3OutsideDt} → ${outsideQh.decision} (${outsideQh.reason}) ${pass2 ? "passed" : "FAILED"}`
            )

            const trxDuringQh = await apiPost<any>(`${BASE}/evaluate`, {
                userId,
                notificationType: "transactional_push",
                channel: "push",
                region: "US",
                datetime: s3TrxDt
            })
            const pass3 = trxDuringQh.decision === "allow"
            log(
                `✓ transactional_push at ${s3TrxDt} → ${trxDuringQh.decision} (${trxDuringQh.reason}) ${pass3 ? "passed" : "FAILED"}`
            )
        } catch (e: any) {
            log("ERROR: " + e.message)
        }
        setRunning(null)
    }

    async function runScenario4() {
        const id = "scenario-4"
        setRunning(id)
        setLogs([])
        try {
            const userId = s4UserId || uuid()
            log("=== Scenario 4: Global policies ===\n")
            log(`User ID: ${userId}`)

            await apiPost<any>(`${BASE}/users/${userId}/preferences`, {
                preferences: [{notificationType: s4Type, channel: s4Channel, enabled: true}]
            })

            const inEU = await apiPost<any>(`${BASE}/evaluate`, {
                userId,
                notificationType: s4Type,
                channel: s4Channel,
                region: s4RegionEU,
                datetime: "2026-05-21T12:00:00Z"
            })
            const pass1 = inEU.decision === "deny" && inEU.reason === "blocked_by_global_policy"
            log(
                `\n✓ ${s4Type} in ${s4RegionEU} → ${inEU.decision} (${inEU.reason}) ${pass1 ? "passed" : "FAILED"}`
            )

            const inUS = await apiPost<any>(`${BASE}/evaluate`, {
                userId,
                notificationType: s4Type,
                channel: s4Channel,
                region: s4RegionUS,
                datetime: "2026-05-21T12:00:00Z"
            })
            const pass2 = inUS.decision === "allow"
            log(
                `✓ ${s4Type} in ${s4RegionUS} → ${inUS.decision} (${inUS.reason}) ${pass2 ? "passed" : "FAILED"}`
            )
        } catch (e: any) {
            log("ERROR: " + e.message)
        }
        setRunning(null)
    }

    async function runScenario5() {
        const id = "scenario-5"
        setRunning(id)
        setLogs([])
        try {
            const userId = s5UserId || uuid()
            log("=== Scenario 5: Idempotency ===\n")
            log(`User ID: ${userId}`)

            log("\nFirst call:")
            const r1 = await apiPost<any>(`${BASE}/users/${userId}/preferences`, {
                preferences: [{notificationType: s5Type, channel: s5Channel, enabled: false}]
            })

            log("\nSecond call (same data):")
            const r2 = await apiPost<any>(`${BASE}/users/${userId}/preferences`, {
                preferences: [{notificationType: s5Type, channel: s5Channel, enabled: false}]
            })

            const sameCount = r1.userOverrides.length === r2.userOverrides.length
            log(
                `\n✓ Override count: 1st=${r1.userOverrides.length}, 2nd=${r2.userOverrides.length} — ${
                    sameCount ? "passed (idempotent)" : "FAILED"
                }`
            )

            const evalResult = await apiPost<any>(`${BASE}/evaluate`, {
                userId,
                notificationType: s5Type,
                channel: s5Channel,
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            const pass = evalResult.decision === "deny" && evalResult.reason === "disabled_by_user"
            log(
                `✓ Evaluate ${s5Type} → ${evalResult.decision} (${evalResult.reason}) ${pass ? "passed" : "FAILED"}`
            )
        } catch (e: any) {
            log("ERROR: " + e.message)
        }
        setRunning(null)
    }

    return (
        <div>
            <p style={{fontSize: 14, color: "#6b7280", marginBottom: 16}}>
                Each scenario creates a fresh user (or reuses a custom ID) and runs through the spec
                steps. Edit parameters before running. Request and response bodies are logged.
            </p>

            <ScenarioForm
                title="1. New User & Defaults"
                desc="Verify marketing is OFF and transactional is ON by default"
                running={running === "scenario-1"}
                onRun={runScenario1}
            >
                <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end"}}>
                    <Field label="User ID" value={s1UserId} onChange={setS1UserId} width={280} />
                    <Field
                        label="Marketing type"
                        value={s1MarketingType}
                        onChange={setS1MarketingType}
                        options={ALL_TYPES}
                        width={200}
                    />
                    <Field
                        label="Transactional type"
                        value={s1TransactionalType}
                        onChange={setS1TransactionalType}
                        options={ALL_TYPES}
                        width={200}
                    />
                </div>
            </ScenarioForm>

            <ScenarioForm
                title="2. Change Preferences"
                desc="Toggle a notification type and verify transactional is unaffected"
                running={running === "scenario-2"}
                onRun={runScenario2}
            >
                <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end"}}>
                    <Field label="User ID" value={s2UserId} onChange={setS2UserId} width={280} />
                    <Field
                        label="Type"
                        value={s2Type}
                        onChange={setS2Type}
                        options={ALL_TYPES}
                        width={180}
                    />
                    <Field
                        label="Channel"
                        value={s2Channel}
                        onChange={setS2Channel}
                        options={["email", "sms", "push"]}
                        width={100}
                    />
                    <Field
                        label="Enabled"
                        value={s2Enabled}
                        onChange={setS2Enabled}
                        options={["true", "false"]}
                        width={100}
                    />
                </div>
            </ScenarioForm>

            <ScenarioForm
                title="3. Quiet Hours"
                desc="Set quiet hours and verify marketing is blocked during, allowed outside, transactional unaffected"
                running={running === "scenario-3"}
                onRun={runScenario3}
            >
                <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end"}}>
                    <Field label="User ID" value={s3UserId} onChange={setS3UserId} width={280} />
                </div>
                <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end"}}>
                    <Field
                        label="Marketing type"
                        value={s3Type}
                        onChange={setS3Type}
                        options={ALL_TYPES}
                        width={180}
                    />
                    <Field
                        label="Channel"
                        value={s3Channel}
                        onChange={setS3Channel}
                        options={["email", "sms", "push"]}
                        width={100}
                    />
                </div>
                <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end"}}>
                    <Field label="Quiet start" value={s3Start} onChange={setS3Start} width={100} />
                    <Field label="Quiet end" value={s3End} onChange={setS3End} width={100} />
                    <Field label="Timezone" value={s3Tz} onChange={setS3Tz} width={180} />
                </div>
                <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end"}}>
                    <Field
                        label="During QH datetime"
                        value={s3DuringDt}
                        onChange={setS3DuringDt}
                        width={220}
                    />
                    <Field
                        label="Outside QH datetime"
                        value={s3OutsideDt}
                        onChange={setS3OutsideDt}
                        width={220}
                    />
                    <Field
                        label="Trx check datetime"
                        value={s3TrxDt}
                        onChange={setS3TrxDt}
                        width={220}
                    />
                </div>
            </ScenarioForm>

            <ScenarioForm
                title="4. Global Policies"
                desc="Enable a type and verify it's blocked in restricted region, allowed in other"
                running={running === "scenario-4"}
                onRun={runScenario4}
            >
                <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end"}}>
                    <Field label="User ID" value={s4UserId} onChange={setS4UserId} width={280} />
                    <Field
                        label="Type"
                        value={s4Type}
                        onChange={setS4Type}
                        options={ALL_TYPES}
                        width={180}
                    />
                    <Field
                        label="Channel"
                        value={s4Channel}
                        onChange={setS4Channel}
                        options={["email", "sms", "push"]}
                        width={100}
                    />
                </div>
                <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end"}}>
                    <Field
                        label="Restricted region"
                        value={s4RegionEU}
                        onChange={setS4RegionEU}
                        options={REGIONS}
                        width={100}
                    />
                    <Field
                        label="Allowed region"
                        value={s4RegionUS}
                        onChange={setS4RegionUS}
                        options={REGIONS}
                        width={100}
                    />
                </div>
            </ScenarioForm>

            <ScenarioForm
                title="5. Idempotency"
                desc="Apply the same change twice and verify the state is identical"
                running={running === "scenario-5"}
                onRun={runScenario5}
            >
                <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end"}}>
                    <Field label="User ID" value={s5UserId} onChange={setS5UserId} width={280} />
                    <Field
                        label="Type"
                        value={s5Type}
                        onChange={setS5Type}
                        options={ALL_TYPES}
                        width={180}
                    />
                    <Field
                        label="Channel"
                        value={s5Channel}
                        onChange={setS5Channel}
                        options={["email", "sms", "push"]}
                        width={100}
                    />
                </div>
            </ScenarioForm>

            {logs.length > 0 && (
                <div>
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: 8
                        }}
                    >
                        <span style={{fontSize: 13, fontWeight: 600, color: "#374151"}}>
                            Output
                        </span>
                        <button onClick={clearLogs} style={styles.btnSecondary}>
                            Clear
                        </button>
                    </div>
                    <div style={styles.logBox}>{logs.join("\n")}</div>
                </div>
            )}
        </div>
    )
}

export function App() {
    const [tab, setTab] = useState<"prefs" | "debug">("prefs")
    const [userId, setUserId] = useState("user-1")
    const [prefs, setPrefs] = useState<UserPreferences | null>(null)
    const [error, setError] = useState("")
    const [evalResult, setEvalResult] = useState<EvaluateResponse | null>(null)
    const [evalType, setEvalType] = useState("marketing_email")
    const [evalChannel, setEvalChannel] = useState("email")
    const [evalRegion, setEvalRegion] = useState("EU")
    const [evalDatetime, setEvalDatetime] = useState("2026-05-21T21:30:00Z")
    const [quietStart, setQuietStart] = useState("22:00")
    const [quietEnd, setQuietEnd] = useState("08:00")
    const [quietTz, setQuietTz] = useState("Europe/Berlin")
    const [toggles, setToggles] = useState<Record<string, boolean>>({})

    async function load() {
        setError("")
        try {
            const p = await getPreferences(userId)
            setPrefs(p)
            setEvalResult(null)
            const map: Record<string, boolean> = {}
            for (const t of ALL_TYPES) {
                const override = p.userOverrides.find((o) => o.notificationType === t)
                if (override) {
                    map[t] = override.enabled
                } else {
                    const def = p.defaults.find((d) => d.notificationType === t)
                    map[t] = def?.enabled ?? false
                }
            }
            setToggles(map)
        } catch (e: any) {
            setError(e.message)
        }
    }

    async function toggle(key: string, value: boolean) {
        setToggles((prev) => ({...prev, [key]: value}))
        setError("")
        try {
            const channel = typeChannel(key)
            await updatePreferences(userId, {
                preferences: [{notificationType: key, channel, enabled: value}]
            })
            await load()
        } catch (e: any) {
            setError(e.message)
        }
    }

    async function saveQuietHours() {
        setError("")
        try {
            await updatePreferences(userId, {
                quietHours: {startTime: quietStart, endTime: quietEnd, timezone: quietTz}
            })
            await load()
        } catch (e: any) {
            setError(e.message)
        }
    }

    async function runEvaluate() {
        setError("")
        setEvalResult(null)
        try {
            const r = await evaluate({
                userId,
                notificationType: evalType,
                channel: evalChannel,
                region: evalRegion,
                datetime: evalDatetime
            })
            setEvalResult(r)
        } catch (e: any) {
            setError(e.message)
        }
    }

    return (
        <div style={styles.container}>
            <div style={styles.header}>
                <h1 style={styles.title}>Notification Preferences Service</h1>
                <p style={styles.subtitle}>
                    Unified service for managing notification delivery rules. View and control which
                    notification types can reach a user, across channels, regions, and time zones.
                </p>
            </div>

            <div style={styles.tabs}>
                <button style={styles.tab(tab === "prefs")} onClick={() => setTab("prefs")}>
                    Preferences
                </button>
                <button style={styles.tab(tab === "debug")} onClick={() => setTab("debug")}>
                    Debug Scenarios
                </button>
            </div>

            {tab === "prefs" ? (
                <PreferencesPanel
                    userId={userId}
                    prefs={prefs}
                    onUserIdChange={setUserId}
                    onLoad={load}
                    error={error}
                    toggles={toggles}
                    onToggle={toggle}
                    quietStart={quietStart}
                    quietEnd={quietEnd}
                    quietTz={quietTz}
                    onQuietStartChange={setQuietStart}
                    onQuietEndChange={setQuietEnd}
                    onQuietTzChange={setQuietTz}
                    onSaveQuietHours={saveQuietHours}
                    evalType={evalType}
                    evalChannel={evalChannel}
                    evalRegion={evalRegion}
                    evalDatetime={evalDatetime}
                    onEvalTypeChange={setEvalType}
                    onEvalChannelChange={setEvalChannel}
                    onEvalRegionChange={setEvalRegion}
                    onEvalDatetimeChange={setEvalDatetime}
                    onEvaluate={runEvaluate}
                    evalResult={evalResult}
                />
            ) : (
                <DebugPanel />
            )}

            <div
                style={{
                    fontSize: 12,
                    color: "#9ca3af",
                    textAlign: "center",
                    padding: "16px 0"
                }}
            >
                Notification Preferences Service &middot; Evaluation chain: Channel&nbsp;match →
                Global&nbsp;policy → Quiet&nbsp;hours → User&nbsp;preference → Default
            </div>
        </div>
    )
}
