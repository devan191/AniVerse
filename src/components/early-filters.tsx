const code = `addEventListener("change",function(e){var f=e.target.form;if(f&&"early"in f.dataset&&!("ready"in f.dataset))f.submit()})`;

/** Goes in the layout, so it runs before anything else on the page. See BrowseFilters. */
export const EarlyFilters = () => <script dangerouslySetInnerHTML={{ __html: code }} />;
