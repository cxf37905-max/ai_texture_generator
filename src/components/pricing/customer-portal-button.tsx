'use client';

import { createPortalAction } from '@/actions/create-customer-portal-session';
import { Button } from '@/components/ui/button';
import { Loader2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

interface CustomerPortalButtonProps {
  userId: string;
  returnUrl?: string;
  variant?:
    | 'default'
    | 'outline'
    | 'destructive'
    | 'secondary'
    | 'ghost'
    | 'link'
    | null;
  size?: 'default' | 'sm' | 'lg' | 'icon' | null;
  className?: string;
  children?: React.ReactNode;
}

/** 登录后在新标签页打开账单和订阅管理门户。 */
export function CustomerPortalButton({
  userId,
  returnUrl,
  variant = 'default',
  size = 'default',
  className,
  children,
}: CustomerPortalButtonProps) {
  const t = useTranslations('Dashboard.settings.billing.CustomerPortalButton');
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async () => {
    let portalWindow: Window | null = null;
    try {
      setIsLoading(true);

      // 点击时先打开标签页，避免等待服务端返回后被浏览器拦截。
      portalWindow = window.open('about:blank', '_blank');
      if (!portalWindow) throw new Error('浏览器拦截了账单管理标签页');
      portalWindow.opener = null;

      // 仍由服务端检查身份并创建门户会话。
      const result = await createPortalAction({
        userId,
        returnUrl,
      });

      if (result?.data?.success && result?.data?.data?.url) {
        portalWindow.location.replace(result.data.data.url);
      } else {
        portalWindow.close();
        console.error('Create customer portal error, result:', result);
        toast.error(t('createCustomerPortalFailed'));
      }
    } catch (error) {
      portalWindow?.close();
      console.error('Create customer portal error:', error);
      toast.error(t('createCustomerPortalFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={handleClick}
      disabled={isLoading}
    >
      {isLoading ? (
        <>
          <Loader2Icon className="mr-2 size-4 animate-spin" />
          {t('loading')}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
