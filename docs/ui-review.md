# Flore D’Amore staff app design review

White is the main background. Forest green identifies actions, cream highlights the welcome panel and order total, and gold marks the camera frame. The café’s serif headings remain. The coffee references informed the illustration, menu photography and ordering flow. The app uses branch data for sales, orders, staff and dishes. The new coffee and croissant illustration appears only on sign-in and Home.

## Previews

These captures use isolated test data on an iPhone 17 Pro simulator running iOS 26.5. Menu shows a catalog without photographs. The simulator uses dark system mode to check that the light app, status bar and glass tabs stay readable. [Sign-in](ui-review/sign-in.png) is from the exported web app.

| Home | Menu | Checkout | Orders | Profile |
| --- | --- | --- | --- | --- |
| ![Home](ui-review/ios-home.png) | ![Menu](ui-review/ios-menu.png) | ![Checkout](ui-review/ios-checkout.png) | ![Orders](ui-review/ios-orders.png) | ![Profile](ui-review/ios-profile.png) |

## Screen-by-screen audit

These are the findings from a manual review using **no-ai-design-slop**. The corrections follow **impeccable** for layout and copy and **animate-expo** for motion. The app already had a design system, so the **ui-ux-pro-max** palette and font selection step was skipped.

### Access and navigation

| Screen | Flag | Change |
| --- | --- | --- |
| Opening the app | All-caps introduction and unrelated loading colors | Use the café wordmark, a green spinner and a short loading message. |
| Staff sign-in | Marketing copy and several competing headings | Give the form one heading, visible labels and a recovery link beside Password. Keep invitation activation separate. |
| Invitation activation | Repeated setup instructions | Keep the assigned branch, credentials and next action together. Show errors beside the form. |
| Paused access | Long explanations obscured the way back to work | Shorten the explanation and bring branch selection and account actions forward. |
| Access denied | Decorative warning symbol and a branch list that could extend offscreen | Explain the permission issue and make alternate branches and refresh reachable by scrolling. |
| Network error | Extra badge and nested help panel | Name the affected café, explain how to reconnect, and offer retry with a selectable support reference. |
| Main navigation | Custom bar duplicated system controls and obscured the last rows | Use permission-aware Expo native tabs on iOS and Android with a web fallback. Give fixed-header lists bottom clearance and open focused tasks outside the tabs. |

### Café service

| Screen | Flag | Change |
| --- | --- | --- |
| Home | Competing action tiles and boxes around every total | Give New order priority when permitted. Put branch totals on one line when space allows and list staff tools by task. |
| Menu | Tiny images and destructive controls competed with browsing | Use responsive photos when available, a text list otherwise, underlined categories and search across categories. Put editing behind Manage. |
| Dish details | Emoji and extra panels distracted from the dish | Lead with the dish photo when available, then price, availability in words and notes. |
| Dish and category editors | Inconsistent forms and decorative labels | Share field styles, form widths, photo previews and explicit deletion confirmations. |
| Product media preview | Scroll effects could overpower the product | Respect reduced motion and let the imagery lead. |
| Orders | Large creation control and repeated boxes made bills difficult to compare | Move New order into the header. Separate Active and History and align order numbers, amounts and times, including offline numbers. |
| Checkout | Every bill repeated the same status and failures resembled an empty queue | State the payment status once. Distinguish loading, no bills and failed requests with a retry action. |
| New order and add items | Inactive quantity controls filled every row | Show one add control until selection, then quantity controls. Keep totals and the next action together. |
| Order details and payment | Stacked panels and text arrows hid the amount due | Use dividers and a safe-area footer. Keep payment choice and confirmation explicit. |
| Bill customer and coupon | Separate visual treatments competed with the bill | Match the order’s field and action hierarchy and keep customer and discount information together. |
| Receipt preview | Heavy branding and a text glyph for dismissal | Use a clear close control and high-contrast receipt paper. Preserve the receipt number, tax and print details. |
| Offline queue | Unrelated brown palette and unclear recovery | Use the café palette, pending status and direct review and retry actions. Respect reduced motion. |

### Staff and settings

| Screen | Flag | Change |
| --- | --- | --- |
| Profile | Repeated identity, role and settings links | Show identity once, then the active branch and permitted account actions. |
| Settings and account deletion | Diagnostic clutter and a destructive action among routine tools | Show cache feedback inline. Put printer controls before account deletion and retain confirmation. |
| Printer selection and setup | Duplicate connection labels could suggest an unsupported printer was offline | Give the printer one status, a settings path and an explicit kitchen ticket control where supported. |
| Branch selection and creation | Generic introduction and mismatched editor | Mark the current branch in the list and use shared keyboard-aware controls for creation. |
| Team members | Empty invitation section and too many badges | Show pending invitations only when present, use plain role names and match the activation link wording. |

### Offers, coupons and customers

| Screen | Flag | Change |
| --- | --- | --- |
| Offers and coupons | Repeated branding and duplicate creation actions | Use one header, a single create action in the empty state and concise status rows. |
| New offer or coupon | Sample campaign values looked like saved data | Start with empty fields, use examples as hints and derive the summary from entered values. |
| Generate coupons | Another brand heading obscured branch scope | Explain eligibility above the shared controls. |
| Scan coupon | A text badge and inconsistent permission prompts added noise | Share camera permission and settings controls, keep manual entry available, and distinguish review, success and error states. |
| Scan coupon for an order | Separate permission design and repeated branding | Reuse the camera prompt and provide a clear return to the order. |
| Redemption history | Repeated introduction and a box around each record | Use compact rows with direct customer and bill links. |
| Customer analytics | Tall stacks of individual metrics pushed bills down | Align values, allow wrapping and keep linked bills close to the summary. |
| Flyer PDF and QR placement | Repeated instructions and awkward positioning | Keep artwork and QR placement together. Bound dragging and resizing to the page and expose accessibility actions. |
| Flyer preview | A development placeholder interrupted the workflow | Route the old link to the working, permission-checked flyer editor with its responsive preview. |

Chat and Attendance redirect to Home. Tables redirects to Orders. They have no independent screens.

### Light theme follow-up

| Screen | Flag | Change |
| --- | --- | --- |
| All service screens | Dark surfaces and gold body links competed with prices and status labels | Use white pages, dark text and forest green links. Keep errors and availability legible in words. |
| Sign-in, search and editors | Pale fields could disappear against white | Use a contrasting outline and readable hints. |
| New order and payment | Menu items crowded the cart and disabled actions looked faded | Add space between cart and menu, and give inactive form buttons a muted fill and a readable label. |
| Native tabs and scanners | A single foreground color was unreliable over glass and video | Give tab icons explicit tints. Use dark translucent camera panels with white instructions. |

## Verification

- TypeScript and all 84 automated tests in the release passed, including text and control contrast and portrait and landscape QR placement checks. Expo exported iOS, Android and web bundles.
- Checked the five native tabs in an isolated simulator build. Rendered 20 screens at 320, 390 and 820 pixels wide with service doubles. Checked search and item selection. Tested sign-in validation and the activation link in the exported web app.
- Physical Android devices, live transactions, camera scanning and Bluetooth printing were outside the test run. The placement tests cover QR bounds, not physical touch gestures.
