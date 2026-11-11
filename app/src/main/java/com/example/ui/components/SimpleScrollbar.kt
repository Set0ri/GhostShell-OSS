package com.example.ui.components

import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

fun Modifier.simpleLazyScrollbar(
    state: androidx.compose.foundation.lazy.LazyListState,
    color: Color,
    width: Dp = 2.dp
): Modifier = this.drawWithContent {
    drawContent()
    val layoutInfo = state.layoutInfo
    val totalItemsCount = layoutInfo.totalItemsCount
    if (totalItemsCount > 0 && layoutInfo.visibleItemsInfo.isNotEmpty()) {
        val totalItemsHeight = layoutInfo.visibleItemsInfo.sumOf { it.size }.toFloat()
        val averageItemHeight = totalItemsHeight / layoutInfo.visibleItemsInfo.size
        val estimatedTotalHeight = averageItemHeight * totalItemsCount
        val viewportHeight = layoutInfo.viewportEndOffset - layoutInfo.viewportStartOffset
        if (estimatedTotalHeight > viewportHeight) {
            val firstVisibleIndex = state.firstVisibleItemIndex
            val firstVisibleScrollOffset = state.firstVisibleItemScrollOffset
            val scrolledDistance = firstVisibleIndex * averageItemHeight + firstVisibleScrollOffset
            val maxScrolledDistance = estimatedTotalHeight - viewportHeight
            val scrollRatio = (scrolledDistance / maxScrolledDistance).coerceIn(0f, 1f)
            val barHeight = size.height
            val thumbHeight = (barHeight * (viewportHeight / estimatedTotalHeight)).coerceIn(40f, barHeight / 3f)
            val thumbOffset = (barHeight - thumbHeight) * scrollRatio
            drawRoundRect(
                color = color.copy(alpha = 0.5f),
                topLeft = androidx.compose.ui.geometry.Offset(size.width - width.toPx() - 2f, thumbOffset),
                size = androidx.compose.ui.geometry.Size(width.toPx(), thumbHeight),
                cornerRadius = androidx.compose.ui.geometry.CornerRadius(width.toPx() / 2f)
            )
        }
    }
}
