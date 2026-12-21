import React from "react";
import VersionBanner from "@site/src/components/VersionBanner";

interface RootProps {
    children: React.ReactNode;
}

/**
 * Wrap every docs page so nightly builds can show a channel banner
 */
export default function Root({ children }: RootProps): React.JSX.Element {
    return (
        <>
            <VersionBanner />
            {children}
        </>
    );
}