import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface PlaceholderPageProps {
  title: string;
  description: string;
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">{title}</h1>
        <p className="mt-1 text-[13.5px] text-ink-secondary">{description}</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Ready to build next</CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <p className="text-[13.5px] text-ink-secondary">
            This page is queued after you review the Overview page design.
          </p>
          <Link
            to="/"
            className="mt-3 inline-block text-[13px] font-medium text-brand hover:underline"
          >
            Back to Overview
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
