"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Loader2,
  ShoppingBag,
  Store as StoreIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/language-context";

type SellerStatus = "none" | "pending" | "active";

export default function StorePage() {
  const { t } = useLanguage();
  const d = t.dashboard.store;
  const router = useRouter();

  const [status, setStatus] = useState<SellerStatus | "loading">("loading");
  const [starting, setStarting] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/seller/status");
      if (res.ok) {
        const data = await res.json();
        setStatus(data.status as SellerStatus);
      }
    } catch {
      setStatus("none");
    }
  }, []);

  useEffect(() => {
    // Au retour de l'onboarding Stripe (?onboarding=done|refresh), on nettoie
    // l'URL et on relit l'état réel du compte.
    const params = new URLSearchParams(window.location.search);
    if (params.has("onboarding")) {
      window.history.replaceState({}, "", "/dashboard/store");
    }
    fetchStatus();
  }, [fetchStatus]);

  async function startOnboarding() {
    setStarting(true);
    try {
      const res = await fetch("/api/seller/onboarding", { method: "POST" });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast.error(data?.message || d.error);
        return;
      }

      if (data.onboarded) {
        setStatus("active");
      } else if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      toast.error(d.error);
    } finally {
      setStarting(false);
    }
  }

  const steps = [d.how1, d.how2, d.how3];

  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6 lg:p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <ShoppingBag className="w-6 h-6 text-[#8F00FF]" />
          {d.title}
        </h1>
        <p className="text-gray-500 mt-1">{d.subtitle}</p>
      </div>

      <Card className="p-6 sm:p-8 mb-6">
        {status === "loading" ? (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" />
          </div>
        ) : status === "none" ? (
          <div className="text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#8F00FF]/10 flex items-center justify-center mx-auto">
              <StoreIcon className="w-7 h-7 text-[#8F00FF]" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-gray-900">{d.introTitle}</h2>
            <p className="mt-2 text-sm text-gray-500 max-w-md mx-auto leading-relaxed">
              {d.introDesc}
            </p>
            <p className="mt-3 text-sm font-semibold text-[#8F00FF]">{d.commission}</p>
            <Button className="mt-6" size="lg" onClick={startOnboarding} disabled={starting}>
              {starting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> {d.activating}
                </>
              ) : (
                d.activate
              )}
            </Button>
          </div>
        ) : status === "pending" ? (
          <div className="text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 flex items-center justify-center mx-auto">
              <Clock className="w-7 h-7 text-amber-600" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-gray-900">{d.pendingTitle}</h2>
            <p className="mt-2 text-sm text-gray-500 max-w-md mx-auto leading-relaxed">
              {d.pendingDesc}
            </p>
            <Button className="mt-6" variant="outline" onClick={startOnboarding} disabled={starting}>
              {starting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> {d.activating}
                </>
              ) : (
                d.resume
              )}
            </Button>
          </div>
        ) : (
          <div className="text-center">
            <div className="w-14 h-14 rounded-2xl bg-green-100 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7 text-green-600" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-gray-900 flex items-center justify-center gap-2">
              {d.activeTitle}
              <Badge variant="success" size="sm">
                <CheckCircle2 className="w-3 h-3" />
              </Badge>
            </h2>
            <p className="mt-2 text-sm text-gray-500 max-w-md mx-auto leading-relaxed">
              {d.activeDesc}
            </p>
          </div>
        )}
      </Card>

      {/* Comment ça marche */}
      <Card className="p-6">
        <h3 className="font-semibold text-gray-900 mb-4">{d.howTitle}</h3>
        <ol className="space-y-3">
          {steps.map((step, i) => (
            <li key={i} className="flex items-start gap-3">
              <div className="flex-shrink-0 w-6 h-6 rounded-full bg-[#8F00FF]/10 text-[#8F00FF] font-bold text-xs flex items-center justify-center">
                {i + 1}
              </div>
              <p className="text-sm text-gray-600 leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-gray-400">{d.commission}</p>
      </Card>
    </div>
  );
}
