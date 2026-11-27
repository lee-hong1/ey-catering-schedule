# Schedule viewer redesign — 2026-11-27

The phone screenshot showed controls and repeated counts occupying most of the available height. The schedule must be a destination, not a small panel below configuration.

## References reviewed

- Fantastical full-screen day/week screenshots and DayTicker behavior: https://flexibits.com/fantastical-ios/help/calendar-views
- Fantastical: Apple's Mac App of the Year 2020: https://www.apple.com/pt/newsroom/2020/12/apple-presents-app-store-best-of-2020-winners/
- Linear collapsible navigation and focused view: https://linear.app/changelog/unpublished-collapsible-sidebar

The references inform hierarchy and navigation. No product screenshots or copyrighted UI assets are embedded in this application. Mobbin reference tools were unavailable without a paid subscription; public product references above were used instead.

## Decisions

- Configuration and schedule reading are different routed screens. Opening a sheet changes to `#sheet`; settings return to `#settings`. Both preserve the work date and assignment scope. A real new-tab action is also available.
- Reader has only a 44–46 px header and a 28–30 px count footer. No hero, date cards, filter form or large metric cards remain above the schedule.
- All shifts use a balanced adaptive grid. The natural geometry is selected for the viewport, then the complete sheet is fitted. A shift heading opens that shift's own sheet. All original work rows, including repeated flight numbers, remain separate entries.
- Every sheet initially fits its full contents. Larger reading size, zoom, two-axis pan and clockwise rotation remain available in a small tools popover. Zoom never truncates the scroll surface.
- A date/weekday popover and date-header swipe change the work day. Sheet dragging never changes dates.
- Flight number, STD and same/next-day marker are primary. Previous Asiana number is smaller and rose colored after conversion. Clicking an assignment opens its city/date/weekdays/evidence link without permanently occupying the sheet.
- Counts always describe eligible tasks on the selected work day, including when viewing the all-rows source sheet. Unknown eligibility remains separate and flagged. The footer says work counts, not unique flight counts.
- Existing detailed flight information, public links and future setting/training menus remain accessible.

## Acceptance checks

- Phone portrait and landscape: configuration does not overlap the reader; sheet has at least 85% of the in-page height at normal phone sizes.
- Desktop: all 196 source assignments fit without scrolling at default fit.
- Every shift detail preserves its work rows and can return to all shifts.
- Drag after zoom changes both scroll offsets; reset restores the complete sheet.
- Work-date rules, December conversion, original numbers and separate meal assignments retain existing core tests.
