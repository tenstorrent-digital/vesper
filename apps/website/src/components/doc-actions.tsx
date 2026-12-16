import { Button } from "@tenstorrent/vesper/button";
import {
  Document,
  SliderHorizontal,
  SocialGitHub,
} from "@tenstorrent/vesper/icons";

import { STORYBOOK_URL } from "@/lib/constants";

/**
 * links to a doc's markdown and (for components) its code and stories,
 * rendered below the doc's headline by `src/lib/mdx/remark-doc-actions.mts`
 *
 * @param {string} props.markdownHref - route of the doc's markdown, eg. `/components/button.md`
 * @param {string} [props.sourceHref] - (optional) github url of the component's code
 * @param {string} [props.storybookId] - (optional) storybook id of the component's stories, eg. `components-button`
 */
export function DocActions({
  markdownHref,
  sourceHref,
  storybookId,
}: {
  markdownHref: string;
  sourceHref?: string;
  storybookId?: string;
}) {
  return (
    <div className="gap-vesper-2 flex flex-wrap [&:not(:has(+h1,+h2,+h3,+h4,+h5,+h6))]:mb-vesper-4">
      <Button
        as="a"
        href={markdownHref}
        size="xs"
        variant="tertiary"
        iconLeft={<Document />}
      >
        markdown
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
          source
        </Button>
      )}
      {storybookId && (
        <Button
          as="a"
          href={`${STORYBOOK_URL}/?path=/story/${storybookId}`}
          target="_blank"
          rel="noopener noreferrer"
          size="xs"
          variant="tertiary"
          iconLeft={<SliderHorizontal />}
        >
          storybook
        </Button>
      )}
    </div>
  );
}
