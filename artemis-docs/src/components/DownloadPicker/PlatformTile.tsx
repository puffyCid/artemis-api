import React from "react";
import clsx from "clsx";
import { PlatformDefinition } from "./types";
import styles from "./styles.module.css";

type PlatformTileProps = {
    platform: PlatformDefinition;
    selected: boolean;
    onSelect: (platformId: PlatformDefinition[ "id" ]) => void;
};

/**
 * Setup platform tile
 * @param param0 Object associated with platform
 * @returns `React.JSX.Element` object
 */
export function PlatformTile({ platform, selected, onSelect }: PlatformTileProps): React.JSX.Element {
    return (
        <button
            type="button"
            className={clsx(styles.tile, selected && styles.tileSelected)}
            aria-pressed={selected}
            onClick={() => onSelect(platform.id)}
        >
            <span className={styles.tileName}>{platform.name}</span>
            <span className={styles.tileCue}>{platform.cue}</span>
        </button>
    );
}
