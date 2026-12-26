import { Component, Suspense, lazy, useMemo, type ComponentType, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

type FeatureModule = Record<string, ComponentType | undefined>;
type FeatureLoader = () => Promise<FeatureModule>;

const featureLoaders: Record<Wave2FeatureDir, FeatureLoader> = {
  workspace: () => import('../../features/workspace/index') as unknown as Promise<FeatureModule>,
  'chord-studio': () =>
    import('../../features/chord-studio/index') as unknown as Promise<FeatureModule>,
  'rhyme-finder': () =>
    import('../../features/rhyme-finder/index') as unknown as Promise<FeatureModule>,
  'rhyme-bank': () => import('../../features/rhyme-bank/index') as unknown as Promise<FeatureModule>,
  'flow-lab': () => import('../../features/flow-lab/index') as unknown as Promise<FeatureModule>,
  'adlib-studio': () =>
    import('../../features/adlib-studio/index') as unknown as Promise<FeatureModule>,
  auth: () => import('../../features/auth/index') as unknown as Promise<FeatureModule>,
  settings: () => import('../../features/settings/index') as unknown as Promise<FeatureModule>,
  community: () => import('../../features/community/index') as unknown as Promise<FeatureModule>,
  profile: () => import('../../features/profile/index') as unknown as Promise<FeatureModule>,
};

export type Wave2FeatureDir =
  | 'rhyme-finder'
  | 'rhyme-bank'
  | 'flow-lab'
  | 'workspace'
  | 'chord-studio'
  | 'adlib-studio'
  | 'auth'
  | 'settings'
  | 'community'
  | 'profile';

class SlotErrorBoundary extends Component<
  { name: string; children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Lỗi không xác định khi hiển thị module.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="m-4 rounded-studio border border-danger/40 bg-danger/10 p-4 text-sm text-ink">
          <p className="font-semibold text-danger">Không thể tải module {this.props.name}</p>
          <p className="mt-1 text-xs text-ink-2">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

const lazyCache = new Map<string, ComponentType>();

function getLazyComponent(feature: Wave2FeatureDir, exportName: string, fallbackLabel: string): ComponentType {
  const cacheKey = `${feature}:${exportName}`;
  const cached = lazyCache.get(cacheKey);
  if (cached) return cached;

  const loader: FeatureLoader | undefined = featureLoaders[feature];
  const Comp = lazy<ComponentType>(async (): Promise<{ default: ComponentType }> => {
    if (!loader) {
      return {
        default: () => (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <p className="text-sm font-medium text-ink">{fallbackLabel}</p>
            <p className="mt-1 text-xs text-ink-2">
              Module đang được khởi tạo cục bộ (`src/features/{feature}/index.ts`).
            </p>
          </div>
        ),
      };
    }
    const mod = await loader();
    const Resolved = mod[exportName] ?? mod.default;
    if (!Resolved) {
      return {
        default: () => (
          <div className="p-6 text-xs text-warn">
            Không tìm thấy export <code>{exportName}</code> trong <code>src/features/{feature}/index.ts</code>.
          </div>
        ),
      };
    }
    return { default: Resolved };
  });

  lazyCache.set(cacheKey, Comp);
  return Comp;
}

export function FeatureSlot({
  feature,
  exportName,
  fallbackLabel,
}: {
  feature: Wave2FeatureDir;
  exportName: string;
  fallbackLabel: string;
}) {
  const LazyComp = useMemo(
    () => getLazyComponent(feature, exportName, fallbackLabel),
    [feature, exportName, fallbackLabel],
  );

  return (
    <SlotErrorBoundary name={fallbackLabel}>
      <Suspense
        fallback={
          <div className="flex h-full min-h-[200px] items-center justify-center gap-2 text-xs text-ink-2">
            <Loader2 className="h-4 w-4 animate-spin text-beat" />
            <span>Đang tải {fallbackLabel}...</span>
          </div>
        }
      >
        <LazyComp />
      </Suspense>
    </SlotErrorBoundary>
  );
}
