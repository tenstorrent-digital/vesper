import type { ComponentProps, ElementType } from "react";

import {
  Button,
  type ButtonProps,
  type ButtonSize,
} from "@/components/button/button";
import {
  ErrorSolid,
  Info,
  InfoSolid,
  SuccessSolid,
  WarningSolid,
} from "@/components/icons/icons";
import {
  Typography,
  type TypographyVariant,
} from "@/components/typography/typography";
import { cn } from "@/utils/cn";

export const ADMONITION_SIZES = ["sm", "md"] as const;

export const ADMONITION_VARIANTS = [
  "info",
  "success",
  "warning",
  "danger",
  "secondary",
] as const;

export type AdmonitionSize = (typeof ADMONITION_SIZES)[number];

export type AdmonitionVariant = (typeof ADMONITION_VARIANTS)[number];

export interface AdmonitionProps<
  C extends ElementType = "button",
> extends ComponentProps<"div"> {
  /** The size of the admonition. Affects padding and typography. @default md */
  size?: AdmonitionSize;
  /** The visual variant of the admonition, which determines its color scheme and icon. @default info */
  variant?: AdmonitionVariant;
  /** When `true`, renders the admonition with a more subdued, subtle appearance. @default false */
  subtle?: boolean;
  /**
   * Props passed to the optional call-to-action button rendered alongside the admonition content.
   *
   * The presence of this prop will render a small contrast-themed button to the right of the admonition content.
   */
  cta?: Omit<ButtonProps<C>, "size" | "variant" | "as">;
  /** Sets the `ElementType` the cta will render as. @default button */
  ctaAs?: C;
}

const ADMONITION_TYPOGRAPHY_VARIANTS: {
  [S in AdmonitionSize]: TypographyVariant;
} = {
  md: "copy-sm",
  sm: "copy-xxs",
};

const ADMONITION_CTA_SIZES: {
  [S in AdmonitionSize]: ButtonSize;
} = {
  md: "sm",
  sm: "xs",
};

/**
 * A callout component for displaying informational, success, warning, or error messages with an optional call-to-action button.
 *
 * @param {AdmonitionVariant} [props.variant] - (optional) The visual variant determining color and icon. @default info
 * @param {AdmonitionSize} [props.size] - (optional) The size of the admonition. @default md
 * @param {boolean} [props.subtle] - (optional) Renders the admonition with a more subdued appearance
 * @param {ButtonProps} [props.cta] - (optional) Props for an action button rendered alongside the content
 * @param {React.ElementType} [props.ctaAs] - (optional) Element type to render for the cta. @default button
 *
 * You may also pass any additional props to the underlying `div` element
 *
 * @example
 * <Admonition variant="warning">
 *   Your session will expire in 5 minutes.
 * </Admonition>
 *
 * @example
 * <Admonition
 *   variant="danger"
 *   size="md"
 *   cta={{ children: "Retry", onClick: handleRetry }}
 * >
 *   Failed to save changes.
 * </Admonition>
 */
export function Admonition<C extends ElementType = "button">(
  props: AdmonitionProps<C>,
) {
  const {
    className,
    size = "md",
    variant = "info",
    ctaAs = "button",
    cta,
    children,
    subtle,
    ...rest
  } = props;
  return (
    <div
      className={cn(
        "vesper-admonition",
        `vesper-admonition-${size}`,
        `vesper-admonition-${variant}`,
        subtle && "vesper-admonition-subtle",
        className,
      )}
      {...rest}
    >
      <div className="vesper-admonition-content">
        <span className="vesper-admonition-icon">
          {variant === "danger" && <ErrorSolid />}
          {variant === "info" && <InfoSolid />}
          {variant === "secondary" && <Info />}
          {variant === "success" && <SuccessSolid />}
          {variant === "warning" && <WarningSolid />}
        </span>
        <Typography
          as="div"
          variant={ADMONITION_TYPOGRAPHY_VARIANTS[size]}
          className="vesper-admonition-children"
        >
          {children}
        </Typography>
      </div>
      {cta && (
        <Button
          type="button"
          // typescript can't relate the generic `cta` props to `ButtonProps<typeof ctaAs>`
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          {...(cta as ButtonProps<typeof ctaAs>)}
          as={ctaAs}
          variant="contrast"
          size={ADMONITION_CTA_SIZES[size]}
        />
      )}
    </div>
  );
}
