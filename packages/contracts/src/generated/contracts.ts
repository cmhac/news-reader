/* eslint-disable */
/**
 * Generated from packages/contracts/schemas. DO NOT EDIT BY HAND.
 * Run `pnpm gate contracts --write` to regenerate.
 */

export type AccountEvidence = ("domain_handle" | "bluesky_verified" | "unverified")
export type AccountRunStatus = ("ok" | "error" | "handle_mismatch")
/**
 * Where an alert device lives (spec 102): web = Web Push in a browser or installed web app; android = the Android app through Firebase; desktop = the desktop app, which shows alerts itself while running.
 */
export type AlertPlatform = ("web" | "android" | "desktop")
/**
 * How often unread newsletter alerts may come (spec 102): arrival = as they arrive, at most one an hour; few = 9 AM, 1 PM and 6 PM; daily = once a day at the reader's time.
 */
export type AlertFrequency = ("arrival" | "few" | "daily")
export type EmbedKind = ("external" | "images" | "record" | "video")
/**
 * Where a domain rule came from (spec 124): main = the outlet's main domain; admin = typed by an administrator; suggestion = a suggestion an administrator accepted; automatic = added by the news job because it is clearly the outlet's own.
 */
export type DomainAddedBy = ("main" | "admin" | "suggestion" | "automatic")
export type ErrorTriageStatus = ("new" | "triaged" | "pr_open" | "fixed" | "ignored" | "reopened")
/**
 * Any item, discriminated by platform.
 */
export type Item = (ItemNews | ItemNewsletter | ItemBluesky | ItemBlueskyRepost)
/**
 * What became of a news site found in a trend (spec 141).
 */
export type FoundSiteState = ("added" | "waiting" | "dismissed" | "skipped")
/**
 * What added a news story (spec 124): account = the outlet's own Bluesky account; shares = enough people shared it on Bluesky; trends = people linked to it in a Bluesky trend (spec 141).
 */
export type ItemRoute = ("account" | "shares" | "trends")
/**
 * Which topic model made a label or story group (spec 113): heavy = four encoders; distilled = one small encoder. Both run during the comparison; one is chosen to ship.
 */
export type TopicModel = ("heavy" | "distilled")
export type SenderDetectedAs = ("substack" | "beehiiv" | "address" | "keyword" | "other")
export type SenderStatus = ("pending" | "approved" | "rejected")
/**
 * How the sender was found (spec 095). The database default is rules.
 */
export type SenderFoundBy = ("rules" | "model" | "reader")
/**
 * Where a reader is in the setup steps (spec 062). No value means not started.
 */
export type OnboardingState = ("not_started" | "in_progress" | "finished" | "skipped")
/**
 * What is known about one address for one outlet (spec 123): checking = asked, not confirmed yet; confirmed = it led to the outlet's own site; set_aside = not asked again unless an administrator asks.
 */
export type OutletShortLinkState = ("checking" | "confirmed" | "set_aside")
export type Service = ("news" | "gmail" | "bluesky" | "admin" | "alerts" | "topics" | "trends")
export type Platform = ("news" | "newsletter" | "bluesky")
export type PostKind = ("original" | "quote" | "repost")
/**
 * What a worker builds before the item is stored (a newsletter or a post from a reader's own follows). No ids, owner or times set by the pipeline. News items are stored by the Bluesky ingest pass through item posts, not as raw items.
 */
export type RawItem = (RawItemNewsletter | RawItemBluesky)
export type Theme = ("system" | "light" | "dark" | "eink")
/**
 * How a newsletter sender was found (spec 095): today's rules, the newsletter sender model, or the reader adding it from a Gmail search.
 */
export type SenderFoundBy1 = ("rules" | "model" | "reader")
/**
 * Where a shared story stands (spec 124): counting = people are counted; added = in the feed; removed = an administrator removed it, and shares never bring it back.
 */
export type SharedStoryState = ("counting" | "added" | "removed")
/**
 * Whether a short-link service belongs to one outlet (own, such as nyti.ms) or serves many (general, such as bit.ly) (spec 123).
 */
export type ShortLinkServiceKind = ("own" | "general")
/**
 * Why the topic bar picked a topic by itself (spec 121): busy = far more items than usual in 2 days; common = among the most common specific topics of the week.
 */
export type TopicPickKind = ("busy" | "common")
/**
 * Why reading Bluesky's trends failed (spec 141): gone = the list was removed; changed = it has a shape the app does not know; other = anything else.
 */
export type TrendErrorKind = ("gone" | "changed" | "other")
export type WorkerRunStatus = ("running" | "success" | "error")

export interface ContractBundle {
"account-evidence"?: AccountEvidence
"account-run-status"?: AccountRunStatus
"account-run"?: AccountRun
admin?: Admin
"alert-device"?: AlertDevice
"alert-frequency"?: AlertFrequency
"alert-platform"?: AlertPlatform
"alert-push"?: AlertPush
"approval-fetch"?: ApprovalFetch
"bar-topic"?: BarTopic
"bluesky-account"?: BlueskyAccount
"bluesky-embed"?: BlueskyEmbed
"bluesky-follow"?: BlueskyFollow
"domain-added-by"?: DomainAddedBy
"embed-kind"?: EmbedKind
"error-triage-status"?: ErrorTriageStatus
"feed-entry"?: FeedEntry
"followed-topic"?: FollowedTopic
"found-site-state"?: FoundSiteState
"found-site"?: FoundSite
"gmail-account"?: GmailAccount
"gmail-sync-change"?: GmailSyncChange
"google-token"?: GoogleToken
"ignored-domain"?: IgnoredDomain
invitation?: Invitation
"item-bluesky-repost"?: ItemBlueskyRepost
"item-bluesky"?: ItemBluesky
"item-news"?: ItemNews
"item-newsletter"?: ItemNewsletter
"item-post"?: ItemPost
"item-rank"?: ItemRank
"item-route-entry"?: ItemRouteEntry
"item-route"?: ItemRoute
"item-section-topic"?: ItemSectionTopic
"item-topic"?: ItemTopic
item?: Item
"newsletter-body"?: NewsletterBody
"newsletter-featured-image"?: NewsletterFeaturedImage
"newsletter-image"?: NewsletterImage
"newsletter-preview"?: NewsletterPreview
"newsletter-sender"?: NewsletterSender
"newsletter-share"?: NewsletterShare
"onboarding-state"?: OnboardingState
"outlet-request"?: OutletRequest
"outlet-short-link-state"?: OutletShortLinkState
"outlet-short-link"?: OutletShortLink
"pending-post"?: PendingPost
"pipeline-error"?: PipelineError
platform?: Platform
"post-kind"?: PostKind
"raw-item-bluesky"?: RawItemBluesky
"raw-item-newsletter"?: RawItemNewsletter
"raw-item"?: RawItem
"reader-alerts"?: ReaderAlerts
"reader-collection-item"?: ReaderCollectionItem
"reader-collection"?: ReaderCollection
"reader-hidden-item"?: ReaderHiddenItem
"reader-item-state"?: ReaderItemState
"reader-queue-item"?: ReaderQueueItem
"reader-saved-item"?: ReaderSavedItem
"reader-settings"?: ReaderSettings
"reader-source"?: ReaderSource
"reader-started-item"?: ReaderStartedItem
"run-summary"?: RunSummary
"sender-detected-as"?: SenderDetectedAs
"sender-found-by"?: SenderFoundBy1
"sender-status"?: SenderStatus
service?: Service
"shared-read"?: SharedRead
"shared-story-state"?: SharedStoryState
"shared-story"?: SharedStory
"short-link-service-kind"?: ShortLinkServiceKind
"short-link-service"?: ShortLinkService
"short-link"?: ShortLink
"signup-settings"?: SignupSettings
"skipped-link"?: SkippedLink
"source-account"?: SourceAccount
"source-domain"?: SourceDomain
"source-link-count"?: SourceLinkCount
"source-settings"?: SourceSettings
source?: Source
"storage-cleanup-entry"?: StorageCleanupEntry
"story-group-fix"?: StoryGroupFix
"story-group-item"?: StoryGroupItem
"story-group-section"?: StoryGroupSection
"story-group"?: StoryGroup
"story-picture"?: StoryPicture
"story-sharer"?: StorySharer
suspension?: Suspension
theme?: Theme
"topic-correction"?: TopicCorrection
"topic-model"?: TopicModel
"topic-pick-kind"?: TopicPickKind
"topic-pick"?: TopicPick
"topic-settings"?: TopicSettings
"topic-vector"?: TopicVector
topic?: Topic
"trend-error-kind"?: TrendErrorKind
"trend-health"?: TrendHealth
"trend-item"?: TrendItem
"trend-snapshot-name"?: TrendSnapshotName
"trend-snapshot"?: TrendSnapshot
trend?: Trend
"trends-alert-push"?: TrendsAlertPush
"worker-run-status"?: WorkerRunStatus
"worker-run"?: WorkerRun
}
/**
 * One account's outcome in one ingest pass.
 */
export interface AccountRun {
id?: string
account_id: string
worker_run_id?: (string | null)
started_at: string
finished_at: string
status: AccountRunStatus
http_status?: (number | null)
posts_seen?: number
items_created?: number
items_updated?: number
posts_recorded?: number
skipped?: {
repost?: number
reply?: number
no_link?: number
no_link_card?: number
invalid_card?: number
off_domain?: number
unresolved_link?: number
}
latency_ms?: (number | null)
error_message?: (string | null)
}
/**
 * A reader allowed to run the service: change the shared catalogue (outlets and their Bluesky accounts), read ingest runs and errors, and manage accounts. Rows are added by hand or by the owner in the app. Exactly one row may be the owner, the first administrator, who alone grants and revokes the role.
 */
export interface Admin {
user_id: string
created_at?: string
/**
 * The owner: set once by the spec 078 migration to the earliest administrator; nobody can change it through the API.
 */
is_owner?: boolean
}
/**
 * One device or browser that receives a reader's alerts (spec 102). Web rows carry the Web Push endpoint and keys; android rows the Firebase token; desktop rows no address.
 */
export interface AlertDevice {
id: string
owner_id: string
device_key: string
platform: AlertPlatform
endpoint?: (string | null)
p256dh?: (string | null)
auth?: (string | null)
created_at?: string
last_seen_at?: string
failed_at?: (string | null)
}
/**
 * Everything an unread newsletter alert sends to a device (spec 102, FR-021): the count, whether to set the icon badge, and the feed link. Never a sender, subject or newsletter text.
 */
export interface AlertPush {
count: number
badge: boolean
url: "/feed"
}
/**
 * One quick fetch, run by the reader's app, of a newly approved newsletter sender's mail from the last 30 days (spec 089). Counts and outcome only, never email content. Written only through the approval-fetch database functions.
 */
export interface ApprovalFetch {
id?: string
owner_id: string
sender_id: string
started_at?: string
/**
 * Set once, when the fetch ends.
 */
finished_at?: (string | null)
state: ("running" | "done" | "stopped" | "failed")
/**
 * Emails read from Gmail.
 */
checked: number
/**
 * Newsletters stored.
 */
stored: number
/**
 * Why the fetch stopped or failed.
 */
stop_reason?: ("undone" | "rejected" | "signed-out" | "replaced" | "time" | "gmail-refused" | "token-refused" | "error" | null)
}
/**
 * A topic the topic bar can show and a reader can follow (spec 121): the short list in data/short-topics.json, plus the main topics.
 */
export interface BarTopic {
/**
 * A short word such as ai, or the main topic's code.
 */
id: string
name: string
/**
 * An item belongs when it has any of these topic codes.
 * 
 * @minItems 1
 * @maxItems 5
 */
codes: [string]|[string, string]|[string, string, string]|[string, string, string, string]|[string, string, string, string, string]
/**
 * The main topic it belongs to; its own code for a main topic.
 */
main_code: string
/**
 * The broader short topic it is part of, such as science for space.
 */
inside: (string | null)
is_main: boolean
}
export interface BlueskyAccount {
owner_id: string
handle: string
did: string
last_follow_sync_at?: (string | null)
}
export interface BlueskyEmbed {
kind: EmbedKind
uri: string
title?: string
thumb_url?: string
}
export interface BlueskyFollow {
id?: string
owner_id: string
did: string
handle: string
display_name?: (string | null)
avatar_url?: (string | null)
selected?: boolean
next_poll_at?: (string | null)
last_post_at?: (string | null)
last_polled_at?: (string | null)
consecutive_failures?: number
}
/**
 * One row of the per-reader feed view: the sort key, the item, the reader's read state and the source the item belongs to (for labels and the source filter).
 */
export interface FeedEntry {
id: string
feed_time: string
/**
 * The sort key (spec 093): feed time plus the posting-frequency credit; absent means the feed time. Never shown.
 */
rank_time?: string
item: Item
is_read: boolean
read_at: (string | null)
/**
 * The outlet, for news items; null otherwise.
 */
source_id: (string | null)
/**
 * The newsletter sender, for newsletters; null otherwise.
 */
sender_id: (string | null)
/**
 * Outlet name, sender display name (else address), or the Bluesky handle.
 */
source_name: string
/**
 * Which kind of source the item comes from.
 */
source_kind: ("outlet" | "newsletter" | "bluesky")
/**
 * The outlet's logo: its oldest active Bluesky account's profile picture; null for newsletters, Bluesky posts and outlets without one (spec 038).
 */
source_avatar_url?: (string | null)
/**
 * True when the reader hid this entry's outlet; always false for newsletters and Bluesky posts.
 */
hidden: boolean
/**
 * True when the reader hid this one item from their feed (spec 043); absent means false. Separate from hidden (the outlet) and from read state.
 */
item_hidden?: boolean
/**
 * When the reader saved this news article or newsletter for later (specs 100, 108); null or absent when not saved. The Saved page's order, latest first.
 */
saved_at?: (string | null)
/**
 * False only for a newsletter the reader saved and kept after stopping following its sender (spec 100); absent means true. Such newsletters show only on the Saved page.
 */
sender_followed?: boolean
/**
 * A newsletter's featured pictures in reading order, only while its sender always loads images; null otherwise (spec 044). Exactly one of url and storage_path is set per picture.
 * 
 * @minItems 1
 * @maxItems 3
 */
featured_images?: ([{
url: (string | null)
storage_path: (string | null)
width: number
height: number
}]|[{
url: (string | null)
storage_path: (string | null)
width: number
height: number
}, {
url: (string | null)
storage_path: (string | null)
width: number
height: number
}]|[{
url: (string | null)
storage_path: (string | null)
width: number
height: number
}, {
url: (string | null)
storage_path: (string | null)
width: number
height: number
}, {
url: (string | null)
storage_path: (string | null)
width: number
height: number
}] | null)
/**
 * The named collection this entry is listed from (spec 110); only on a collection's own list.
 */
collection_id?: string
/**
 * When the item was added to the collection being listed (spec 110); that list's order, latest first. Only on a collection's own list.
 */
added_at?: string
/**
 * Topic codes for the shown model (main path, second path, facets), with the reader's own Wrong topic fix applied (spec 113); absent or empty means unlabelled. Filters the feed, never orders it. At most 20 codes (main path 6, second path 6, facets 4).
 */
topics?: string[]
/**
 * The item's story group for the shown model, unless the reader split it out (spec 113).
 */
story_group_id?: (string | null)
/**
 * How many other items in the reader's feed share this story (spec 113).
 */
story_others?: number
/**
 * True when a newer item on the same story leads the fold; the card shows only inside the fold (spec 113). Sort position is unchanged.
 */
story_folded?: boolean
/**
 * The item's place in the reader's queue, lowest first (spec 149). Only on the queue's own list.
 */
queue_place?: number
/**
 * When the item was added to the reader's queue (spec 149). Only on the queue's own list.
 */
queued_at?: string
}
/**
 * A news item. Shared by all readers; owner, sender and Bluesky fields do not exist.
 */
export interface ItemNews {
id?: string
platform: "news"
external_id: string
url: string
title: string
description?: (string | null)
image_url?: (string | null)
published_at?: (string | null)
first_seen_at: string
feed_time: string
created_at?: string
source_id: string
}
/**
 * A newsletter item. Belongs to one reader (owner_id) and one approved sender.
 */
export interface ItemNewsletter {
id?: string
platform: "newsletter"
external_id: string
url: string
title: string
description?: (string | null)
image_url?: (string | null)
published_at?: (string | null)
first_seen_at: string
feed_time: string
created_at?: string
owner_id: string
sender_id: string
}
/**
 * An original or quote Bluesky post. title holds the post text. via_did is derived by the database: the author.
 */
export interface ItemBluesky {
id?: string
platform: "bluesky"
external_id: string
url: string
title: string
description?: (string | null)
image_url?: (string | null)
published_at?: (string | null)
first_seen_at: string
feed_time: string
created_at?: string
author_did: string
author_handle: string
embed?: (BlueskyEmbed | null)
via_did?: string
post_kind: ("original" | "quote")
reposter_did?: null
reposter_handle?: null
}
/**
 * A repost shown with a label. author_* is the original author; reposter_* is the followed account that reposted. via_did is derived by the database: the reposter.
 */
export interface ItemBlueskyRepost {
id?: string
platform: "bluesky"
external_id: string
url: string
title: string
description?: (string | null)
image_url?: (string | null)
published_at?: (string | null)
first_seen_at: string
feed_time: string
created_at?: string
author_did: string
author_handle: string
embed?: (BlueskyEmbed | null)
via_did?: string
post_kind: "repost"
reposter_did: string
reposter_handle: string
}
/**
 * A topic a reader follows and its place in their order (spec 121). At most 10 a reader, held by the database.
 */
export interface FollowedTopic {
owner_id: string
topic_id: string
/**
 * Set to the end when followed; changed by order_followed_topics.
 */
position?: number
created_at?: string
}
/**
 * A news site seen in a trend that no outlet owns, what confirmed it and what became of it (spec 141).
 */
export interface FoundSite {
id: string
host: string
name?: (string | null)
handle?: (string | null)
bluesky_verified?: boolean
wikidata_news?: boolean
clash?: (string | null)
state: FoundSiteState
source_id?: (string | null)
first_seen_at?: string
checked_at?: string
added_at?: (string | null)
}
export interface GmailAccount {
owner_id: string
email: string
history_id?: (string | null)
watch_expires_at?: (string | null)
connected_at?: string
last_sync_at?: (string | null)
needs_reconnect_since?: (string | null)
/**
 * Set when the saved Google grant holds gmail.modify (spec 040); null for a read-only grant.
 */
sync_enabled_at?: (string | null)
/**
 * Gmail id of the reader's "News reader" label (spec 040), kept by the Gmail worker.
 */
label_id?: (string | null)
/**
 * When the reader turned on moving approved newsletters out of the inbox (spec 118); null while it is off.
 */
move_newsletters_since?: (string | null)
/**
 * When the worker finished moving the newsletters already in the inbox for this turn-on (spec 118); null while that is still to do or moving is off.
 */
inbox_cleared_at?: (string | null)
/**
 * When the in-app first pass started (spec 062); once per connection.
 */
first_pass_started_at?: (string | null)
/**
 * When the in-app first pass ended.
 */
first_pass_finished_at?: (string | null)
/**
 * Emails the first pass checked.
 */
first_pass_checked?: (number | null)
/**
 * Senders the first pass found.
 */
first_pass_senders?: (number | null)
/**
 * Received time of the oldest email the first pass checked.
 */
first_pass_back_to?: (string | null)
}
/**
 * One stored newsletter's Gmail change still to make (spec 040): the app label and/or a read state. One row per reader and item; only the latest wish is kept.
 */
export interface GmailSyncChange {
owner_id: string
item_id: string
/**
 * The item's external_id (Gmail message id).
 */
message_id: string
add_label?: boolean
/**
 * Take the message out of the inbox (spec 118). Only set together with add_label.
 */
leave_inbox?: boolean
/**
 * true = mark read, false = mark unread, null = leave as is.
 */
want_read?: (boolean | null)
queued_at?: string
attempts?: number
}
/**
 * Metadata only. The refresh token lives in Vault and is never part of any schema.
 */
export interface GoogleToken {
owner_id: string
vault_secret_id: string
/**
 * @minItems 1
 */
scopes: [string, ...(string)[]]
created_at?: string
updated_at?: string
}
/**
 * A suggested domain an administrator ignored for one outlet (spec 124).
 */
export interface IgnoredDomain {
source_id: string
host: string
section?: string
created_at?: string
}
/**
 * An administrator's invitation for one email address to create an account while sign-up is invite-only (spec 096). Holds only the address, who invited, dates and status. Waiting until accepted; expired 30 days after its email was last sent. Written only through the admin functions and the auth.users insert trigger.
 */
export interface Invitation {
id: string
/**
 * Trimmed and lower case.
 */
email: string
/**
 * The administrator who invited; null once that account is deleted.
 */
invited_by?: (string | null)
invited_at: string
/**
 * 30 days after the invitation was created or last resent.
 */
expires_at: string
/**
 * When the invitation email last went out; null until it does.
 */
last_sent_at?: (string | null)
/**
 * True when the latest send failed.
 */
send_failed: boolean
/**
 * When the account for this address was created.
 */
accepted_at?: (string | null)
/**
 * The account created from this invitation; set together with accepted_at.
 */
account_id?: (string | null)
}
/**
 * A Bluesky post that shared a news item, with its engagement counts when last read.
 */
export interface ItemPost {
id?: string
item_id: string
account_id?: (string | null)
author_did: string
uri: string
posted_at: string
text: string
like_count?: number
repost_count?: number
reply_count?: number
quote_count?: number
counts_read_at: string
created_at?: string
}
/**
 * The ranking time of one stored item (spec 093): for a news item or newsletter, its feed time plus a credit for a source that posts rarely; for any other item, its feed time. Written only by the database when the item is stored.
 */
export interface ItemRank {
item_id: string
/**
 * Items per day from the same outlet or newsletter sender over the 30 days up to the item; null for an item with no credit (a Bluesky post).
 */
rate: (number | null)
/**
 * 2 hours per halving of the rate below the reference (48 a day for outlets, 2 for newsletters), at most 12.
 */
credit_hours: number
/**
 * The item's feed time plus credit_hours; the feed sorts by it.
 */
rank_time: string
computed_at?: string
}
/**
 * Which route added a news story (spec 124).
 */
export interface ItemRouteEntry {
item_id: string
route: ItemRoute
added_at?: string
}
/**
 * One model's label for one section of a reader's newsletter (spec 113); the anchor opens the newsletter at that section. Owner-only.
 */
export interface ItemSectionTopic {
item_id: string
model: TopicModel
section_index: number
owner_id: string
anchor: string
/**
 * @minItems 0
 * @maxItems 6
 */
main_path?: []|[string]|[string, string]|[string, string, string]|[string, string, string, string]|[string, string, string, string, string]|[string, string, string, string, string, string]
/**
 * @minItems 1
 * @maxItems 6
 */
second_path?: ([string]|[string, string]|[string, string, string]|[string, string, string, string]|[string, string, string, string, string]|[string, string, string, string, string, string] | null)
weight: number
}
/**
 * One model's topic label for one item (spec 113): main path top level first, optional second path, facets. owner_id is null for news and the reader for newsletters.
 */
export interface ItemTopic {
item_id: string
model: TopicModel
owner_id: (string | null)
status: ("labelled" | "no_topic" | "failed")
/**
 * @minItems 0
 * @maxItems 6
 */
main_path?: []|[string]|[string, string]|[string, string, string]|[string, string, string, string]|[string, string, string, string, string]|[string, string, string, string, string, string]
/**
 * @minItems 1
 * @maxItems 6
 */
second_path?: ([string]|[string, string]|[string, string, string]|[string, string, string, string]|[string, string, string, string, string]|[string, string, string, string, string, string] | null)
/**
 * @maxItems 4
 */
facets?: []|[string]|[string, string]|[string, string, string]|[string, string, string, string]
/**
 * @maxItems 16
 */
codes?: []|[string]|[string, string]|[string, string, string]|[string, string, string, string]|[string, string, string, string, string]|[string, string, string, string, string, string]|[string, string, string, string, string, string, string]|[string, string, string, string, string, string, string, string]|[string, string, string, string, string, string, string, string, string]|[string, string, string, string, string, string, string, string, string, string]|[string, string, string, string, string, string, string, string, string, string, string]|[string, string, string, string, string, string, string, string, string, string, string, string]|[string, string, string, string, string, string, string, string, string, string, string, string, string]|[string, string, string, string, string, string, string, string, string, string, string, string, string, string]|[string, string, string, string, string, string, string, string, string, string, string, string, string, string, string]|[string, string, string, string, string, string, string, string, string, string, string, string, string, string, string, string]
model_version: string
failures?: number
labelled_at?: string
}
export interface NewsletterBody {
item_id: string
owner_id: string
html: string
size_bytes: number
created_at?: string
/**
 * When the Gmail worker chose (or found no) featured picture for this letter; null = never checked (spec 044).
 */
featured_checked_at?: (string | null)
/**
 * Version of the Gmail worker's preview rules that produced this letter's feed preview (items.description); null = made before spec 060. The worker recomputes older ones (spec 060).
 */
preview_version?: (number | null)
}
/**
 * One chosen featured picture of a newsletter, for its reader (spec 044). Exactly one of url (a remote picture) and image_id (a stored email picture) is set; the database checks that and the shape (width/height between 1:2 and 3:1).
 */
export interface NewsletterFeaturedImage {
id?: string
item_id: string
owner_id: string
/**
 * Reading order in the letter, 1 to 3.
 */
position: number
/**
 * The remote picture's address; null for a stored email picture.
 */
url?: (string | null)
/**
 * The stored email picture (newsletter_images.id); null for a remote picture.
 */
image_id?: (string | null)
/**
 * Real pixel width.
 */
width: number
/**
 * Real pixel height.
 */
height: number
created_at?: string
}
export interface NewsletterImage {
id?: string
item_id: string
owner_id: string
storage_path: string
content_id?: (string | null)
content_type: string
size_bytes: number
/**
 * Real pixel width read from the picture's header; null when unknown (spec 044).
 */
width?: (number | null)
/**
 * Real pixel height; null when unknown (spec 044).
 */
height?: (number | null)
}
/**
 * A text-only preview of one recent email from a newsletter sender the reader has not decided on yet (spec 052): subject, Gmail's short snippet and received time. At most 5 per sender; deleted when the sender is approved or rejected, or deleted.
 */
export interface NewsletterPreview {
id?: string
owner_id: string
sender_id: string
/**
 * The provider's message id (Gmail's id, not the Message-ID header).
 */
message_id: string
subject?: string
/**
 * A short plain-text excerpt of the message, as the provider gives it.
 */
snippet?: string
received_at: string
created_at?: string
}
export interface NewsletterSender {
id?: string
owner_id: string
address: string
display_name?: (string | null)
detected_as: SenderDetectedAs
status?: SenderStatus
first_seen_at?: string
decided_at?: (string | null)
/**
 * Message-ID header of the newest newsletter-looking message seen from this sender, without angle brackets (spec 035).
 */
latest_message_id?: (string | null)
/**
 * The display name with letter case ignored and spaces trimmed and collapsed, empty for no name; generated by the database. One sender per reader, address and name_key (spec 050).
 */
name_key?: string
/**
 * When the provider received that message (spec 035).
 */
latest_message_at?: (string | null)
/**
 * When the worker last filled this waiting sender's previews from the lookback window; cleared when it returns to waiting (spec 052).
 */
previews_filled_at?: (string | null)
found_by?: SenderFoundBy
/**
 * The model bundle version that suggested this sender; set only when found_by is model (spec 095).
 */
model_version?: (string | null)
/**
 * The model's score for the email that suggested this sender, 0 to 1; set only when found_by is model (spec 095).
 */
model_score?: (number | null)
}
/**
 * A public link to one of a reader's stored newsletters (spec 057). No row means not shared. Anyone with the token can read a cleaned copy.
 */
export interface NewsletterShare {
token: string
item_id: string
owner_id: string
created_at?: string
}
/**
 * A reader's request that an outlet be added to the preset list. Readers create them through request_outlet and see only their own; the administrator answers every waiting request for a domain at once.
 */
export interface OutletRequest {
id: string
owner_id: string
name: string
/**
 * What the reader typed.
 */
website: string
/**
 * The bare web domain of website: no scheme, www., port, path or trailing dot.
 */
domain: string
note?: (string | null)
status: ("waiting" | "added" | "not_added")
created_at?: string
/**
 * Set when the administrator answers; null while waiting.
 */
answered_at?: (string | null)
}
/**
 * What is known about one address as a short-link service for one outlet (spec 123).
 */
export interface OutletShortLink {
source_id: string
host: string
state: OutletShortLinkState
/**
 * @maxItems 3
 */
links?: []|[string]|[string, string]|[string, string, string]
asked_at?: (string | null)
check_requested_at?: (string | null)
}
/**
 * A post whose short link could not be resolved yet; retried for up to 24 hours.
 */
export interface PendingPost {
uri: string
account_id: string
short_url: string
first_seen_at?: string
attempts?: number
}
/**
 * fingerprint is the lowercase hex SHA-256 of service|error_type|top_frame, where top_frame is the first frame of our own code in the traceback without line numbers or values.
 */
export interface PipelineError {
id?: string
fingerprint: string
service: Service
error_type: string
top_frame: string
message: string
traceback: string
occurrences?: number
first_seen_at?: string
last_seen_at?: string
last_fired_at?: (string | null)
triage_status?: ErrorTriageStatus
pr_url?: (string | null)
}
export interface RawItemBluesky {
platform: "bluesky"
external_id: string
url: string
title: string
description?: (string | null)
image_url?: (string | null)
published_at?: (string | null)
author_did: string
author_handle: string
embed?: (BlueskyEmbed | null)
post_kind: PostKind
reposter_did?: (string | null)
reposter_handle?: (string | null)
}
export interface RawItemNewsletter {
platform: "newsletter"
external_id: string
url: string
title: string
description?: (string | null)
image_url?: (string | null)
published_at?: (string | null)
sender_address: string
html: string
}
/**
 * A reader's alert and icon badge choices (spec 102). No row means alerts and badge off and the first-time ask not answered. last_alert_* are written by the alerts worker only.
 */
export interface ReaderAlerts {
owner_id: string
alerts_on: boolean
frequency: AlertFrequency
/**
 * Local time for daily alerts; default 08:00.
 */
daily_time: string
badge_on: boolean
/**
 * IANA time zone name from the reader's device.
 */
time_zone: string
/**
 * When the reader answered the first-time ask; null means not answered.
 */
answered_at?: (string | null)
last_alert_at?: (string | null)
last_alert_count?: (number | null)
updated_at?: string
}
/**
 * One saved item filed into one of the reader's named collections (spec 110). Only saved items can be filed; unsaving removes it from every collection; deleting the collection keeps it saved.
 */
export interface ReaderCollectionItem {
collection_id: string
owner_id: string
item_id: string
/**
 * When it was added: the collection's order, latest first.
 */
added_at?: string
}
/**
 * A reader's named collection of saved items (spec 110). Private to the reader. The default collection All is not a row: it is every saved mark.
 */
export interface ReaderCollection {
id?: string
owner_id: string
/**
 * Trimmed, 1 to 40 characters, unique per reader ignoring case, never "All" in any case.
 */
name: string
/**
 * When the reader made it.
 */
created_at?: string
/**
 * When an item was last added; the Saved page lists collections most recently added-to first.
 */
last_added_at?: string
}
/**
 * One feed item a reader has hidden from their own feed (spec 043). No row means shown. Separate from read state.
 */
export interface ReaderHiddenItem {
owner_id: string
item_id: string
created_at?: string
}
export interface ReaderItemState {
owner_id: string
item_id: string
read_at?: string
}
/**
 * One item in the reader's queue of things to read next (spec 149): news or the reader's own newsletters. Reading or hiding the item removes it. Queuing is not saving.
 */
export interface ReaderQueueItem {
owner_id: string
item_id: string
/**
 * The order, lowest first. Left out when adding: the item goes to the end. A place between two others is allowed, which is how Undo puts one back.
 */
place?: number
/**
 * When it was added. Breaks a tie between equal places.
 */
added_at?: string
}
/**
 * One news article or newsletter a reader saved for later (specs 100, 108). No row means not saved. Separate from read and hidden state; created_at is when it was saved.
 */
export interface ReaderSavedItem {
owner_id: string
item_id: string
created_at?: string
}
export interface ReaderSettings {
owner_id: string
theme: Theme
/**
 * Spec 062; null means not started.
 */
onboarding_state?: (OnboardingState | null)
/**
 * 1 welcome, 2 outlets, 3 topics (spec 121), 4 Gmail, 5 newsletters, 6 alerts; set while in_progress.
 */
onboarding_step?: (number | null)
onboarding_updated_at?: (string | null)
updated_at?: string
}
/**
 * An outlet the reader chose for their feed (spec 062). No row means the outlet is left out of the feed.
 */
export interface ReaderSource {
owner_id: string
source_id: string
created_at?: string
}
/**
 * One newsletter a reader got into: scrolled by a screen or turned a page (spec 128). Written once and never removed; an unread, started newsletter stays in the feed's pinned group. How far the reader got stays on the device.
 */
export interface ReaderStartedItem {
owner_id: string
item_id: string
started_at?: string
}
/**
 * What a worker reports when a run finishes.
 */
export interface RunSummary {
items_seen: number
items_written: number
error_summary: (string | null)
}
/**
 * One reading of public Bluesky posts for shared stories, kept 30 days (spec 124).
 */
export interface SharedRead {
id: string
worker_run_id?: (string | null)
started_at: string
finished_at: string
ok: boolean
posts_read?: number
links_matched?: number
stories_added?: number
read_through?: (string | null)
gap_from?: (string | null)
gap_to?: (string | null)
error_message?: (string | null)
}
/**
 * A story of an outlet that people shared on Bluesky (spec 124). Holds a number of people, never who they are.
 */
export interface SharedStory {
id: string
source_id: string
url: string
story_date: string
first_shared_at: string
people?: number
title?: (string | null)
description?: (string | null)
state?: SharedStoryState
item_id?: (string | null)
added_at?: (string | null)
removed_at?: (string | null)
}
/**
 * A known short-link service: one of the starting set, or learned from an outlet's own account (spec 123).
 */
export interface ShortLinkService {
host: string
kind: ShortLinkServiceKind
learned_at?: string
}
/**
 * A link-shortener address and the first non-shortener address it leads to.
 */
export interface ShortLink {
url: string
resolved_url: string
resolved_at?: string
}
/**
 * The one-row sign-up setting (spec 096): while invite_only is true, a new account needs a waiting invitation. Only the owner changes it, through admin_set_invite_only.
 */
export interface SignupSettings {
/**
 * Always true: the table has exactly one row.
 */
id: true
invite_only: boolean
/**
 * The owner who last changed it; null for the migration's seed or once that account is deleted.
 */
changed_by?: (string | null)
changed_at: string
}
/**
 * A post skipped because of its link, kept for 7 days (spec 123). Never the post's text, headline or image.
 */
export interface SkippedLink {
uri: string
account_id: string
url: string
site: string
reason: ("off_domain" | "unresolved_link")
posted_at: string
}
/**
 * A Bluesky account the news feed ingests for a source. The admin tool writes identity and active; the ingest pass writes the reading columns.
 */
export interface SourceAccount {
id?: string
source_id: string
did: string
handle: string
/**
 * The account's Bluesky profile picture (spec 038), written by the news worker; null when it has none or none was seen yet.
 */
avatar_url?: (string | null)
active?: boolean
evidence: AccountEvidence
checked_at: string
handle_checked_at?: (string | null)
handle_mismatch_since?: (string | null)
read_through?: (string | null)
next_read_at?: (string | null)
/**
 * When set, the next read goes back 7 days, then clears it (spec 123).
 */
reread_requested_at?: (string | null)
last_success_at?: (string | null)
last_item_at?: (string | null)
consecutive_failures?: number
failure_reported?: boolean
created_at?: string
/**
 * When the links in this account's recent posts were counted for suggested domains; empty until then (spec 124).
 */
links_counted_at?: (string | null)
}
/**
 * An address, with an optional section, that belongs to an outlet or is left out of it (spec 124).
 */
export interface SourceDomain {
id: string
source_id: string
host: string
section?: string
belongs?: boolean
added_by?: DomainAddedBy
created_at?: string
}
/**
 * An outlet's own link posts in one day by site and first section, kept 30 days (spec 124). An empty host counts links that can't be suggested.
 */
export interface SourceLinkCount {
source_id: string
day: string
host: string
section?: string
posts: number
}
/**
 * How an outlet's stories are chosen (spec 124).
 */
export interface SourceSettings {
source_id: string
keep_other_sites?: boolean
share_minimum?: (2 | 3 | 4 | 5 | 10)
updated_at?: string
}
export interface Source {
id?: string
slug: string
name: string
homepage_url: string
domain: string
paywalled: boolean
active?: boolean
created_at?: string
}
export interface StorageCleanupEntry {
id?: string
bucket: string
path: string
created_at?: string
done_at?: (string | null)
}
/**
 * A reader's Not the same story: takes one item out of its fold for that reader only (spec 113).
 */
export interface StoryGroupFix {
owner_id?: string
item_id: string
group_id: string
created_at?: string
}
/**
 * One news item in a story group (spec 113); an item is in at most one group per model.
 */
export interface StoryGroupItem {
group_id: string
item_id: string
model: TopicModel
similarity: number
}
/**
 * A section of a reader's newsletter that covers a story group (spec 113). Owner-only.
 */
export interface StoryGroupSection {
group_id: string
item_id: string
section_index: number
owner_id: string
similarity: number
}
/**
 * Several outlets' items on the same story, grouped by one model (spec 113). first_time is the earliest member's feed time.
 */
export interface StoryGroup {
id?: string
model: TopicModel
model_version: string
first_time: string
created_at?: string
}
/**
 * How many people's previews of a story carried one picture (spec 124). Holds the picture's code, never whose it was.
 */
export interface StoryPicture {
story_id: string
cid: string
people?: number
first_at: string
}
/**
 * One person's share of one story, kept 7 days (spec 124). The person is a keyed hash, never an account ID or name.
 */
export interface StorySharer {
story_id: string
sharer: string
shared_at: string
title: string
title_key: string
description?: (string | null)
}
/**
 * A reader account an administrator has suspended: the reader cannot sign in or use the app, and every row they own is kept until they are unsuspended or deleted. Never an administrator. Written only through the admin functions (spec 078).
 */
export interface Suspension {
user_id: string
suspended_at: string
/**
 * The administrator who suspended the account; null once that account is deleted.
 */
suspended_by?: (string | null)
}
/**
 * A reader's Wrong topic fix (spec 113): what the model said, which model and version, and what the reader picked (null = none of these fit). Kept for retraining; undo within 10 minutes deletes it.
 */
export interface TopicCorrection {
id?: string
owner_id?: string
item_id: string
section_index?: (number | null)
model: TopicModel
model_version: string
/**
 * @minItems 0
 * @maxItems 6
 */
old_main?: []|[string]|[string, string]|[string, string, string]|[string, string, string, string]|[string, string, string, string, string]|[string, string, string, string, string, string]
/**
 * @maxItems 6
 */
old_second?: ([]|[string]|[string, string]|[string, string, string]|[string, string, string, string]|[string, string, string, string, string]|[string, string, string, string, string, string] | null)
picked_code?: (string | null)
created_at?: string
}
/**
 * A topic the bar now shows a reader by itself, kept so that it stays long enough (spec 121). Counts of the reader's feed only, never what they opened.
 */
export interface TopicPick {
owner_id: string
topic_id: string
kind: TopicPickKind
started_at?: string
}
/**
 * The single settings row: which model's topics and story groups every screen shows during the comparison (spec 113). Admins change it.
 */
export interface TopicSettings {
id?: true
shown_model?: TopicModel
updated_at?: string
updated_by?: (string | null)
}
/**
 * A story vector the topics worker keeps for up to 7 days to group stories (spec 113). section_index -1 is the whole item. Service role only.
 */
export interface TopicVector {
item_id: string
model: TopicModel
section_index?: number
owner_id: (string | null)
/**
 * @minItems 8
 * @maxItems 4096
 */
vector: [number, number, number, number, number, number, number, number, ...(number)[]]
created_at?: string
}
/**
 * One node of the topic tree: IPTC Media Topics (CC BY 4.0) plus the project's own groups (spec 113). Seeded from data/topic-tree.json.
 */
export interface Topic {
code: string
parent_code: (string | null)
level: number
iptc_name: string
reader_name: string
tree_version: string
}
/**
 * How reading Bluesky's trends is going (spec 141). One row, once the job has run.
 */
export interface TrendHealth {
id?: boolean
created_at?: string
last_pass_at: string
last_ok_at?: (string | null)
failing_since?: (string | null)
error_kind?: (TrendErrorKind | null)
last_error?: (string | null)
alerted_at?: (string | null)
list_hash?: (string | null)
list_changed_at?: (string | null)
matched_at?: (string | null)
}
/**
 * An article people linked to in a trend, and whether it matches the trend's other articles (spec 141). No later check removes it (spec 142).
 */
export interface TrendItem {
trend_id: string
item_id: string
matches?: (boolean | null)
}
/**
 * One name a Bluesky trend had while its numbers were saved (spec 150).
 */
export interface TrendSnapshotName {
id: number
key: string
name: string
created_at?: string
}
/**
 * A trend's numbers at one check (spec 150). Numbers only, never a post or a person. The totals are empty when the trend's posts could not be read.
 */
export interface TrendSnapshot {
name_id: number
taken_at: string
post_count?: (number | null)
likes?: (number | null)
reposts?: (number | null)
replies?: (number | null)
quotes?: (number | null)
posts?: (number | null)
posts_15?: (number | null)
posts_30?: (number | null)
posts_60?: (number | null)
breaking_outlets?: (number | null)
}
/**
 * A trend on Bluesky's own list (spec 141): one name of it, and when it was read. Bluesky gives a trend new names, and each is a trend of its own (spec 142). Never a post or a person.
 */
export interface Trend {
id: string
key: string
name: string
created_at?: string
named_at: string
read_at: string
missed?: number
ended_at?: (string | null)
topics?: string[]
outlets?: number
same_as?: (string | null)
matched_at?: (string | null)
}
/**
 * What tells an administrator's device that trending stories stopped working (spec 141): the kind and the page to open, nothing else.
 */
export interface TrendsAlertPush {
kind: "trends_failing"
url: "/admin/outlets"
}
export interface WorkerRun {
id?: string
service: Service
instance: string
started_at?: string
finished_at?: (string | null)
status?: WorkerRunStatus
items_seen?: number
items_written?: number
error_summary?: (string | null)
}
