import {describe, it, expect, beforeEach} from "vitest"
import {NotificationService} from "../src/domain/service"
import {InMemoryRepository} from "../src/infra/repository"
import {
    DefaultPreference,
    GlobalPolicy
} from "../src/domain/types"

function createTestRepo(defaults?: DefaultPreference[], policies?: GlobalPolicy[]) {
    const repo = new InMemoryRepository()
    repo.setDefaultPreferences(
        defaults ?? [
            {notificationType: "marketing_email", channel: "email", enabled: false},
            {notificationType: "marketing_sms", channel: "sms", enabled: false},
            {notificationType: "marketing_push", channel: "push", enabled: false},
            {notificationType: "transactional_email", channel: "email", enabled: true},
            {notificationType: "transactional_sms", channel: "sms", enabled: true},
            {notificationType: "transactional_push", channel: "push", enabled: true}
        ]
    )
    repo.setGlobalPolicies(
        policies ?? [
            {notificationType: "marketing_sms", channel: "sms", region: "EU", allowed: false}
        ]
    )
    return repo
}

const defaultPrefs: DefaultPreference[] = [
    {notificationType: "marketing_email", channel: "email", enabled: false},
    {notificationType: "marketing_sms", channel: "sms", enabled: false},
    {notificationType: "marketing_push", channel: "push", enabled: false},
    {notificationType: "transactional_email", channel: "email", enabled: true},
    {notificationType: "transactional_sms", channel: "sms", enabled: true},
    {notificationType: "transactional_push", channel: "push", enabled: true}
]

const defaultPolicies: GlobalPolicy[] = [
    {notificationType: "marketing_sms", channel: "sms", region: "EU", allowed: false}
]

const U1 = "user-1"
const U2 = "user-2"
const U3 = "user-3"
const U4 = "user-4"
const U5 = "user-5"
const U6 = "user-6"

describe("NotificationService", () => {
    let repo: InMemoryRepository
    let service: NotificationService

    beforeEach(() => {
        repo = createTestRepo(defaultPrefs, defaultPolicies)
        service = new NotificationService(repo)
    })

    describe("Scenario 1: New user and defaults", () => {
        it("should return default preferences for a new user", async () => {
            const prefs = await service.getEffectivePreferences(U1)
            expect(prefs.userOverrides).toHaveLength(0)
            expect(prefs.defaults).toEqual(defaultPrefs)
        })

        it("should allow transactional email by default", async () => {
            const result = await service.evaluate({
                userId: U1,
                notificationType: "transactional_email",
                channel: "email",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("allow")
        })

        it("should deny marketing email by default", async () => {
            const result = await service.evaluate({
                userId: U1,
                notificationType: "marketing_email",
                channel: "email",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("deny")
            expect(result.reason).toBe("disabled_by_default")
        })
    })

    describe("Scenario 2: User preference changes", () => {
        it("should allow user to disable marketing email", async () => {
            await service.updatePreferences(U2, [
                {notificationType: "marketing_email", channel: "email", enabled: false}
            ])

            const result = await service.evaluate({
                userId: U2,
                notificationType: "marketing_email",
                channel: "email",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("deny")
            expect(result.reason).toBe("disabled_by_user")
        })

        it("should allow user to enable marketing email", async () => {
            await service.updatePreferences(U2, [
                {notificationType: "marketing_email", channel: "email", enabled: true}
            ])

            const result = await service.evaluate({
                userId: U2,
                notificationType: "marketing_email",
                channel: "email",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("allow")
        })

        it("should keep transactional email enabled when marketing is disabled", async () => {
            await service.updatePreferences(U2, [
                {notificationType: "marketing_email", channel: "email", enabled: false}
            ])

            const result = await service.evaluate({
                userId: U2,
                notificationType: "transactional_email",
                channel: "email",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("allow")
        })
    })

    describe("Scenario 3: Quiet hours", () => {
        it("should block marketing push during quiet hours", async () => {
            await service.updatePreferences(U3, [
                {notificationType: "marketing_push", channel: "push", enabled: true}
            ])
            await service.updateQuietHours(U3, "22:00", "08:00", "Europe/Berlin")

            const result = await service.evaluate({
                userId: U3,
                notificationType: "marketing_push",
                channel: "push",
                region: "US",
                datetime: "2026-05-21T23:00:00Z"
            })
            expect(result.decision).toBe("deny")
            expect(result.reason).toBe("blocked_by_quiet_hours")
        })

        it("should allow marketing push outside quiet hours", async () => {
            await service.updatePreferences(U3, [
                {notificationType: "marketing_push", channel: "push", enabled: true}
            ])
            await service.updateQuietHours(U3, "22:00", "08:00", "Europe/Berlin")

            const result = await service.evaluate({
                userId: U3,
                notificationType: "marketing_push",
                channel: "push",
                region: "US",
                datetime: "2026-05-21T10:00:00Z"
            })
            expect(result.decision).toBe("allow")
        })

        it("should allow transactional notifications during quiet hours", async () => {
            await service.updatePreferences(U3, [
                {notificationType: "marketing_push", channel: "push", enabled: true}
            ])
            await service.updateQuietHours(U3, "22:00", "08:00", "Europe/Berlin")

            const result = await service.evaluate({
                userId: U3,
                notificationType: "transactional_push",
                channel: "push",
                region: "US",
                datetime: "2026-05-21T23:00:00Z"
            })
            expect(result.decision).toBe("allow")
        })

        it("should handle quiet hours spanning midnight", async () => {
            await service.updatePreferences(U3, [
                {notificationType: "marketing_push", channel: "push", enabled: true}
            ])
            await service.updateQuietHours(U3, "22:00", "06:00", "America/New_York")

            const result = await service.evaluate({
                userId: U3,
                notificationType: "marketing_push",
                channel: "push",
                region: "US",
                datetime: "2026-05-22T03:00:00Z"
            })
            expect(result.decision).toBe("deny")
            expect(result.reason).toBe("blocked_by_quiet_hours")
        })

        it("should respect timezone in quiet hours evaluation", async () => {
            await service.updatePreferences(U3, [
                {notificationType: "marketing_push", channel: "push", enabled: true}
            ])
            await service.updateQuietHours(U3, "22:00", "08:00", "Asia/Tokyo")

            const result = await service.evaluate({
                userId: U3,
                notificationType: "marketing_push",
                channel: "push",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("allow")
        })
    })

    describe("Scenario 4: Global policies", () => {
        it("should block marketing SMS in EU region", async () => {
            await service.updatePreferences(U4, [
                {notificationType: "marketing_sms", channel: "sms", enabled: true}
            ])

            const result = await service.evaluate({
                userId: U4,
                notificationType: "marketing_sms",
                channel: "sms",
                region: "EU",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("deny")
            expect(result.reason).toBe("blocked_by_global_policy")
        })

        it("should allow marketing SMS outside EU region", async () => {
            await service.updatePreferences(U4, [
                {notificationType: "marketing_sms", channel: "sms", enabled: true}
            ])

            const result = await service.evaluate({
                userId: U4,
                notificationType: "marketing_sms",
                channel: "sms",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("allow")
        })

        it("should apply global policy before user preferences", async () => {
            await service.updatePreferences(U4, [
                {notificationType: "marketing_sms", channel: "sms", enabled: true}
            ])

            const result = await service.evaluate({
                userId: U4,
                notificationType: "marketing_sms",
                channel: "sms",
                region: "EU",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("deny")
            expect(result.reason).toBe("blocked_by_global_policy")
        })
    })

    describe("Scenario 5: Idempotency", () => {
        it("should be idempotent when disabling the same preference twice", async () => {
            await service.updatePreferences(U5, [
                {notificationType: "marketing_email", channel: "email", enabled: false}
            ])
            await service.updatePreferences(U5, [
                {notificationType: "marketing_email", channel: "email", enabled: false}
            ])

            const prefs = await service.getEffectivePreferences(U5)
            const override = prefs.userOverrides.find(
                (p) => p.notificationType === "marketing_email" && p.channel === "email"
            )
            expect(override).toBeDefined()
            expect(override!.enabled).toBe(false)

            const result = await service.evaluate({
                userId: U5,
                notificationType: "marketing_email",
                channel: "email",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("deny")
            expect(result.reason).toBe("disabled_by_user")
        })

        it("should be idempotent setting quiet hours twice", async () => {
            await service.updateQuietHours(U5, "22:00", "08:00", "Europe/London")
            await service.updateQuietHours(U5, "22:00", "08:00", "Europe/London")

            const qh = await repo.getQuietHours(U5)
            expect(qh).not.toBeNull()
            expect(qh!.startTime).toBe("22:00")
        })
    })

    describe("Channel mismatch", () => {
        it("should deny when channel does not match notification type", async () => {
            const result = await service.evaluate({
                userId: U6,
                notificationType: "marketing_email",
                channel: "sms",
                region: "US",
                datetime: "2026-05-21T12:00:00Z"
            })
            expect(result.decision).toBe("deny")
            expect(result.reason).toContain("channel_mismatch")
        })
    })
})
