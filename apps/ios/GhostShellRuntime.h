#pragma once
#include <stdint.h>

typedef struct GhostShellSession GhostShellSession;
GhostShellSession *ghostshell_session_create(uint32_t version, uint32_t width, uint32_t height);
char *ghostshell_session_call(GhostShellSession *session, const char *request);
void ghostshell_reply_free(char *reply);
void ghostshell_session_destroy(GhostShellSession *session);

#include <stdbool.h>
typedef struct { double x, y; } GSPoint;
typedef struct { double x, y, toX, toY, began, seconds, height; } GSTravel;
GSTravel ghostshell_travel(GSPoint start, double width, double height, double side, GSPoint ledge,
                           uint32_t kind, double began, bool turn);
GSPoint ghostshell_position(GSTravel path, double now);
