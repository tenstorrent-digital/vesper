import { Button } from "@tenstorrent/vesper/button";
import { Document, SocialGitHub } from "@tenstorrent/vesper/icons";

/**
 * links to a doc's markdown and (for components) its code, rendered below the
 * doc's headline by `src/lib/mdx/remark-doc-actions.mts`
 *
 * @param {string} props.markdownHref - route of the doc's markdown, eg. `/components/button.md`
 * @param {string} [props.sourceHref] - (optional) github url of the component's code
 */
export function DocActions({
  markdownHref,
  sourceHref,
}: {
  markdownHref: string;
  sourceHref?: string;
}) {
  return (
    <div className="gap-vesper-2 flex flex-wrap">
      <Button
        as="a"
        href={markdownHref}
        size="xs"
        variant="tertiary"
        iconLeft={<Document />}
      >
        view as markdown
      </Button>
      {sourceHref && (
        <Button
          as="a"
          href={sourceHref}
          target="_blank"
          rel="noopener noreferrer"
          size="xs"
          variant="tertiary"
          iconLeft={<SocialGitHub />}
        >
          view source
        </Button>
      )}
    </div>
  );
}
