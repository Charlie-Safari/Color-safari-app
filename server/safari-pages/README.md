# Protected Color Safari book pages

Keep each paid original as `<page-slug>.png` here. The application build publishes the `app/` folder, and the originals are served by the authenticated Safari Page endpoint.

To publish a paid page, add its index and a stable slug to its official book in `app/coloring-pages.js`. Include dimensions, a description, and a small public thumbnail. Keep the full image outside the public asset folder. Register its `book-id:page-slug` key in `safari_private.official_book_catalog` with `paid = true`. Register the original file digest in `app/official-source-check.js` so Photo Studio can recognize that original.

Publish the catalog entry and protected file together. The endpoint checks that the file exists before sending a payment request. The Jungle Safari preview contains two free pages.
