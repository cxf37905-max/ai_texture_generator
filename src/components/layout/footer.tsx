import { BrandWordmark } from '@/components/layout/brand-wordmark';
import Container from '@/components/layout/container';
import { Logo } from '@/components/layout/logo';
import { TextureGeneratorLink } from '@/components/layout/texture-generator-link';
import { websiteConfig } from '@/config/website';
import { LocaleLink } from '@/i18n/navigation';
import { Routes } from '@/routes';
import { ArrowUpRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

const legalLinkClass =
  'text-xs text-muted-foreground transition-colors hover:text-foreground';
const actionLinkClass =
  'flex items-center justify-between gap-4 py-1.5 text-sm transition-colors hover:text-foreground';

export function Footer() {
  const t = useTranslations();
  const supportEmail = websiteConfig.legal.supportEmail;
  const brandName = t('Metadata.name');

  return (
    <footer className="border-t bg-background">
      <Container className="max-w-[1328px] px-[18px] sm:px-6">
        <div className="flex flex-col gap-6 py-8 sm:flex-row sm:justify-between sm:gap-8 sm:py-11">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Logo />
              <BrandWordmark name={brandName} />
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              {t('Marketing.footer.tagline')}
            </p>
          </div>

          <div className="w-full max-w-64">
            <a
              href={`mailto:${supportEmail}`}
              className={`${actionLinkClass} text-muted-foreground`}
            >
              <span className="wrap-anywhere">{supportEmail}</span>
              <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
            </a>
            <TextureGeneratorLink
              className={`${actionLinkClass} font-medium text-primary`}
            >
              {t('Marketing.footer.createTexture')}
              <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
            </TextureGeneratorLink>
            <LocaleLink href={Routes.Pricing} className={actionLinkClass}>
              {t('Marketing.navbar.pricing.title')}
              <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
            </LocaleLink>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t py-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} {brandName}
          </span>
          <nav
            aria-label={t('Marketing.footer.legal.title')}
            className="flex flex-wrap gap-x-5 gap-y-2"
          >
            <LocaleLink href={Routes.PrivacyPolicy} className={legalLinkClass}>
              {t('Marketing.footer.legal.items.privacyPolicy')}
            </LocaleLink>
            <LocaleLink href={Routes.TermsOfService} className={legalLinkClass}>
              {t('Marketing.footer.legal.items.termsOfService')}
            </LocaleLink>
          </nav>
        </div>
      </Container>
    </footer>
  );
}
