# Contract: UI

- Letter view (phone and wide): no images banner, images button, menu, "Remote image hidden" box or "not saved" notice. The phone bar keeps back, sender, Mark unread, Share.
- Letter body: `prepareNewsletter` is always called with images on; tracking pixels and remote CSS pictures still dropped; the CSP allows pictures from sender servers always; broken pictures show alt text.
- Approved senders row: caret and panel removed; name, address, stored count, Reject remain. Waiting row caret (recent emails) unchanged.
- Shared letter page: unchanged.
- Privacy page "Images" section: approved senders' pictures load automatically; tracking pixels and remote style pictures blocked; the sender can see the request; shared links hide pictures until the visitor loads them.
