# syntax=docker/dockerfile:1.7

ARG MAVEN_IMAGE=mirror.gcr.io/library/maven:3.9-eclipse-temurin-25
ARG NODE_IMAGE=mirror.gcr.io/library/node:24-bookworm
ARG BASE_IMAGE=appsmith/base-ce:release@sha256:582f7f6e46f4ca3562d0812ef9f4f41cab495625f4a4fcdbc3a9337117802c3a

# ==============================================================================
# Stage 1: Build Appsmith Java Server (Maven + Java 25)
# ==============================================================================
FROM ${MAVEN_IMAGE} AS server-builder

WORKDIR /build/server
COPY app/server/ ./

RUN cat > /root/.m2-settings.xml <<'EOF'
<settings>
  <mirrors>
    <mirror>
      <id>google-maven-central</id>
      <name>Google Maven Central Mirror</name>
      <url>https://maven-central.storage-download.googleapis.com/maven2/</url>
      <mirrorOf>central</mirrorOf>
    </mirror>
  </mirrors>
</settings>
EOF

RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -s /root/.m2-settings.xml -T 1C clean package -DskipTests -Dspotless.check.skip=true

RUN set -eux; \
    mkdir -p /out/mongo/plugins; \
    cp -v ./appsmith-server/target/server-*.jar /out/mongo/server.jar; \
    for jar in ./appsmith-plugins/*/target/*.jar; do \
      case "$(basename "$jar")" in \
        original-*) continue ;; \
        *) cp -v "$jar" /out/mongo/plugins/ ;; \
      esac; \
    done

# ==============================================================================
# Stage 2: Build Client UI, RTS & MCP (Node 24 + Yarn Berry)
# ==============================================================================
FROM ${NODE_IMAGE} AS client-builder

ARG GIT_SHA=local

ENV HUSKY=0 \
    CI=false \
    NODE_OPTIONS="--max-old-space-size=8192"

RUN corepack enable

WORKDIR /build/app/client
COPY app/client/ ./

# Minimal git repo so postinstall (husky/git hooks) & scripts referencing git work cleanly
RUN git init /build && \
    git -C /build config user.email "build@mtsc.vn" && \
    git -C /build config user.name "MTS Build"

RUN --mount=type=cache,target=/root/.yarn/berry/cache \
    yarn install --immutable

# Build Client UI
RUN REACT_APP_CLIENT_LOG_LEVEL=ERROR \
    REACT_APP_SENTRY_RELEASE="${GIT_SHA}" \
    node --max-old-space-size=8192 scripts/build.js

# Build RTS (Real-Time Server)
RUN cd /build/app/client/packages/rts && \
    yarn install --immutable && \
    yarn run tsc --noEmit && \
    rm -rf dist && \
    node build.js

# Build MCP Server
RUN cd /build/app/client/packages/mcp && \
    yarn install --immutable && \
    yarn run check-types && \
    rm -rf dist && \
    node build.js

# ==============================================================================
# Stage 3: Runtime Image (appsmith/base-ce:release)
# ==============================================================================
FROM ${BASE_IMAGE}

ARG GIT_SHA=local
ARG APP_VERSION=v1.0.0-mts-p14g-dsapp

ENV APPSMITH_INSTANCE_NAME="MTS | P14G DSAPP" \
    APPSMITH_MAIL_SUPPORT="p14g@mtsc.vn" \
    APPSMITH_REPLY_TO="p14g@mtsc.vn" \
    APPSMITH_DISABLE_TELEMETRY="true" \
    APPSMITH_DISABLE_INTERCOM="true" \
    APPSMITH_DISABLE_BETTERBUGS="true"

COPY deploy/docker/fs /

# Generate /opt/appsmith/info.json (without jq, which is not preinstalled in base-ce)
RUN printf '{\n  "commitSha": "%s",\n  "commitUrl": "",\n  "githubRef": "refs/heads/mts-p14g-dsapp",\n  "githubRunUrl": "",\n  "version": "%s",\n  "imageBuiltAt": "%s",\n  "isCI": false\n}\n' \
      "${GIT_SHA}" "${APP_VERSION}" "$(date -u -Iseconds)" > /opt/appsmith/info.json

# Server artifacts (MongoDB edition)
COPY --from=server-builder /out/mongo /opt/appsmith/server/mongo

# Client UI, RTS & MCP artifacts
COPY --from=client-builder /build/app/client/build /opt/appsmith/editor/
COPY --from=client-builder /build/app/client/packages/rts/dist /opt/appsmith/rts/
COPY --from=client-builder /build/app/client/packages/mcp/dist /opt/appsmith/mcp/

# Create git-storage directory with group writable permissions
RUN mkdir --mode 775 "/dev/shm/git-storage"

ENV PATH /opt/bin:/opt/java/bin:/opt/node/bin:$PATH

RUN <<END
  set -o errexit

  if ! [ -f /opt/appsmith/info.json ]; then
    echo "Missing /opt/appsmith/info.json" >&2
    exit 1
  fi

  if ! [ -f /opt/appsmith/server/mongo/server.jar ]; then
    echo "Missing MongoDB server.jar file" >&2
    exit 1
  fi

  # Make all *.sh files executable, excluding node_modules.
  find /opt/appsmith \( -name node_modules -prune \) -o \( -type f -name '*.sh' \) -exec chmod +x '{}' +

  # Ensure all custom command-scripts have executable permission
  chmod +x /opt/bin/* /watchtower-hooks/*.sh

  # Disable setuid/setgid bits for the files inside container.
  find / \( -path /proc -prune \) -o \( \( -perm -2000 -o -perm -4000 \) -exec chmod -s '{}' + \) || true

  mkdir -p /.mongodb/mongosh /appsmith-stacks
  chmod ugo+w /etc /appsmith-stacks
  chmod -R ugo+w /var/run /.mongodb /etc/ssl /usr/local/share
END

LABEL org.opencontainers.image.title="MTS | P14G DSAPP" \
      org.opencontainers.image.description="MTS | P14G DSAPP (Whitelabeled Appsmith CE)" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${GIT_SHA}" \
      com.centurylinklabs.watchtower.lifecycle.pre-check=/watchtower-hooks/pre-check.sh \
      com.centurylinklabs.watchtower.lifecycle.pre-update=/watchtower-hooks/pre-update.sh

EXPOSE 80
EXPOSE 443
ENTRYPOINT [ "/opt/appsmith/entrypoint.sh" ]
HEALTHCHECK --interval=15s --timeout=15s --start-period=60s --retries=10 CMD "/opt/appsmith/healthcheck.sh"
CMD ["/usr/bin/supervisord", "-n"]
