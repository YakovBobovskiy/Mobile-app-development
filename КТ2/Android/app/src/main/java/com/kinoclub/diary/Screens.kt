package com.kinoclub.diary

import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.widget.doAfterTextChanged
import androidx.fragment.app.Fragment
import java.text.DateFormat
import java.util.Date
import java.util.Locale

internal val canvasColor = Color.rgb(23, 22, 24)
private val surface = Color.rgb(37, 35, 39)
private val ink = Color.rgb(251, 243, 233)
private val muted = Color.rgb(202, 189, 182)
private val accent = Color.rgb(234, 183, 116)
private val error = Color.rgb(255, 163, 153)

abstract class DiaryScreen(private val title: String, private val selectedTab: Int = -1) : Fragment() {
    protected val host get() = requireActivity() as MainActivity
    protected val diary get() = host.diary
    protected val movie get() = movies.firstOrNull { it.id == arguments?.getString("movie") } ?: movies.first()
    protected val match = ViewGroup.LayoutParams.MATCH_PARENT
    protected val wrap = ViewGroup.LayoutParams.WRAP_CONTENT

    protected fun dp(value: Int) = (value * resources.displayMetrics.density + .5f).toInt()

    protected fun column() = LinearLayout(requireContext()).apply { orientation = LinearLayout.VERTICAL }

    protected fun row() = LinearLayout(requireContext()).apply { gravity = Gravity.CENTER_VERTICAL }

    protected fun shape(color: Int, radius: Int = 16) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(radius).toFloat()
    }

    protected fun text(value: String, size: Int = 16, color: Int = ink, bold: Boolean = false) = TextView(requireContext()).apply {
        this.text = value
        textSize = size.toFloat()
        setTextColor(color)
        if (bold) setTypeface(typeface, Typeface.BOLD)
    }

    protected fun LinearLayout.addBlock(view: View, top: Int = 0) {
        addView(view, LinearLayout.LayoutParams(match, wrap).apply { topMargin = dp(top) })
    }

    protected fun button(label: String, primary: Boolean = false, action: () -> Unit) = text(label, 15, if (primary) canvasColor else ink, true).apply {
        minHeight = dp(48)
        gravity = Gravity.CENTER
        setPadding(dp(12), dp(8), dp(12), dp(8))
        background = RippleDrawable(ColorStateList.valueOf(0x33888888), shape(if (primary) accent else surface, 12), null)
        isFocusable = true
        setOnClickListener { action() }
    }

    protected fun cover(movie: Movie, height: Int) = text(movie.title, if (height > 85) 25 else 15, ink, true).apply {
        minHeight = dp(height)
        gravity = Gravity.CENTER
        typeface = Typeface.create("serif", Typeface.BOLD)
        setPadding(dp(16), dp(10), dp(16), dp(10))
        background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(movie.tone, surface)).apply {
            cornerRadius = dp(16).toFloat()
        }
    }

    protected fun movieRow(movie: Movie, subtitle: String = "${movie.year} · ${movie.genre}", action: () -> Unit = { host.show(MovieScreen(), movie) }): View {
        return row().apply {
            minimumHeight = dp(72)
            setPadding(dp(12), dp(8), dp(12), dp(8))
            background = RippleDrawable(ColorStateList.valueOf(0x33888888), shape(surface), null)
            addView(text(movie.title.take(1), 22, ink, true).apply {
                gravity = Gravity.CENTER
                background = shape(movie.tone, 10)
            }, LinearLayout.LayoutParams(dp(46), dp(48)))
            addView(column().apply {
                setPadding(dp(12), 0, dp(12), 0)
                addBlock(text(movie.title, 16, ink, true))
                addBlock(text(subtitle, 13, muted), 3)
            }, LinearLayout.LayoutParams(0, wrap, 1f))
            addView(text("›", 20, muted))
            isFocusable = true
            setOnClickListener { action() }
        }
    }

    protected fun heading(label: String) = text(label, 21, ink, true)

    protected fun hint(label: String) = text(label, 15, muted).apply { setLineSpacing(dp(3).toFloat(), 1f) }

    protected fun field(label: String, multiline: Boolean = false) = EditText(requireContext()).apply {
        hint = label
        setTextColor(ink)
        setHintTextColor(muted)
        textSize = 16f
        inputType = if (multiline) InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE else InputType.TYPE_CLASS_TEXT
        if (multiline) { minLines = 4; gravity = Gravity.TOP } else isSingleLine = true
        minimumHeight = dp(54)
        setPadding(dp(14), dp(12), dp(14), dp(12))
        background = shape(surface, 12)
    }

    protected abstract fun fill(content: LinearLayout, state: Bundle?)

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View {
        return column().apply {
            setBackgroundColor(canvasColor)
            isFocusableInTouchMode = true
            val header = row().apply {
                setPadding(dp(20), dp(4), dp(20), 0)
                if (selectedTab < 0) addView(button("‹") { host.onBackPressedDispatcher.onBackPressed() }.apply {
                    contentDescription = "Назад"
                }, LinearLayout.LayoutParams(dp(48), dp(48)).apply { marginEnd = dp(12) })
                addView(text(title, if (selectedTab < 0) 19 else 25, ink, true).apply {
                    gravity = Gravity.CENTER_VERTICAL
                    minHeight = dp(56)
                })
            }
            addBlock(header)
            addView(ScrollView(requireContext()).apply {
                isFillViewport = true
                addView(column().apply {
                    setPadding(dp(20), dp(10), dp(20), dp(24))
                    fill(this, savedInstanceState)
                })
            }, LinearLayout.LayoutParams(match, 0, 1f))
            if (selectedTab >= 0) addBlock(row().apply {
                setPadding(dp(12), dp(8), dp(12), dp(10))
                for ((index, label) in listOf("Главная", "Каталог", "Дневник", "Итоги").withIndex()) {
                    addView(button(label, index == selectedTab) {
                        val next = when (index) { 0 -> HomeScreen(); 1 -> CatalogScreen(); 2 -> JournalScreen(); else -> StatsScreen() }
                        host.show(next, root = true)
                    }.apply { textSize = 12f; setPadding(dp(3), 0, dp(3), 0) }, LinearLayout.LayoutParams(0, wrap, 1f).apply {
                        marginStart = dp(3); marginEnd = dp(3)
                    })
                }
            })
            requestFocus()
        }
    }
}

class HomeScreen : DiaryScreen("Киноклуб", 0) {
    override fun fill(content: LinearLayout, state: Bundle?) = with(content) {
        addBlock(heading("Дневник фильмов"))
        addBlock(hint("Выбери фильм, отметь просмотр и сохрани свою оценку."), 8)
        addBlock(button("Открыть каталог", true) { host.show(CatalogScreen(), root = true) }, 20)
        addBlock(button("Хочу посмотреть") { host.show(WatchlistScreen()) }, 8)
    }
}

class CatalogScreen : DiaryScreen("Каталог", 1) {
    override fun fill(content: LinearLayout, state: Bundle?) = with(content) {
        addBlock(button("Поиск по каталогу") { host.show(SearchScreen()) })
        addBlock(heading("Все фильмы"), 20)
        movies.forEach { addBlock(movieRow(it), 9) }
    }
}

class SearchScreen : DiaryScreen("Поиск") {
    override fun fill(content: LinearLayout, state: Bundle?) = with(content) {
        val query = field("Название или жанр").apply { id = R.id.movie_search }
        val results = column()
        addBlock(query)
        addBlock(results, 16)
        fun update() {
            val value = query.text.toString().trim()
            val found = movies.filter { it.title.contains(value, true) || it.genre.contains(value, true) }
            results.removeAllViews()
            if (found.isEmpty()) results.addBlock(hint("Ничего не найдено. Попробуй другое название."))
            found.forEach { results.addBlock(movieRow(it), 8) }
        }
        query.doAfterTextChanged { update() }
        update()
    }
}

class MovieScreen : DiaryScreen("Карточка фильма") {
    override fun fill(content: LinearLayout, state: Bundle?) = with(content) {
        val current = movie
        addBlock(cover(current, 188))
        addBlock(heading(current.title), 18)
        addBlock(hint("${current.year} · ${current.genre}"), 5)
        addBlock(hint(current.summary), 12)
        val watched = diary.entry(current)
        if (watched != null) addBlock(hint("Твоя оценка: ${watched.rating} из 5"), 14)
        addBlock(button(if (watched == null) "Отметить просмотр" else "Изменить запись", true) {
            host.show(LogScreen(), current)
        }, 18)
        if (watched == null) {
            fun planLabel() = if (diary.planned(current)) "Убрать из списка" else "Хочу посмотреть"
            val plan = button(planLabel()) { diary.togglePlan(current) }
            plan.setOnClickListener { diary.togglePlan(current); plan.text = planLabel() }
            addBlock(plan, 8)
        }
    }
}

class WatchlistScreen : DiaryScreen("Хочу посмотреть") {
    override fun fill(content: LinearLayout, state: Bundle?) = with(content) {
        val planned = diary.plannedMovies()
        if (planned.isEmpty()) {
            addBlock(heading("Список пока пуст"))
            addBlock(hint("Сохрани фильм из каталога, чтобы вернуться к нему позже."), 8)
            addBlock(button("Открыть каталог", true) { host.show(CatalogScreen(), root = true) }, 16)
        }
        planned.forEach { addBlock(movieRow(it), 8) }
    }
}

class JournalScreen : DiaryScreen("Дневник", 2) {
    override fun fill(content: LinearLayout, state: Bundle?) = with(content) {
        addBlock(button("Хочу посмотреть") { host.show(WatchlistScreen()) })
        addBlock(button("Мои отзывы") { host.show(ReviewsScreen()) }, 8)
        addBlock(heading("Просмотрено"), 22)
        val watched = diary.watchedMovies()
        if (watched.isEmpty()) addBlock(hint("Здесь появятся фильмы, которые ты отметишь просмотренными."), 8)
        watched.forEach { (movie, entry) -> addBlock(movieRow(movie, "${entry.rating} из 5") { host.show(EntryScreen(), movie) }, 9) }
    }
}

class LogScreen : DiaryScreen("Оценка и отзыв") {
    private var rating = 0

    override fun fill(content: LinearLayout, state: Bundle?) = with(content) {
        val existing = diary.entry(movie)
        rating = state?.getInt("rating") ?: existing?.rating ?: 0
        addBlock(heading(movie.title))
        addBlock(text("Оценка", 16, ink, true), 20)
        val choices = row()
        val warning = text("Выбери оценку от 1 до 5", 14, error).apply { visibility = View.GONE }
        fun renderRating() {
            choices.removeAllViews()
            for (value in 1..5) {
                choices.addView(button(value.toString(), value == rating) {
                    rating = value
                    warning.visibility = View.GONE
                    renderRating()
                    choices.getChildAt(value - 1).requestFocus()
                }.apply { isSelected = value == rating; contentDescription = "$value из 5" }, LinearLayout.LayoutParams(0, wrap, 1f).apply { marginEnd = dp(6) })
            }
        }
        renderRating()
        addBlock(choices, 8)
        addBlock(warning, 6)
        addBlock(text("Отзыв", 16, ink, true), 18)
        val review = field("Что запомнилось? (необязательно)", true).apply {
            id = R.id.movie_review
            setText(existing?.review.orEmpty())
            filters = arrayOf(android.text.InputFilter.LengthFilter(1000))
        }
        addBlock(review, 8)
        addBlock(button("Сохранить", true) {
            if (rating == 0) {
                warning.visibility = View.VISIBLE
                warning.announceForAccessibility(warning.text)
            } else {
                diary.save(movie, rating, review.text.toString().trim())
                host.show(JournalScreen(), root = true)
            }
        }, 16)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putInt("rating", rating)
        super.onSaveInstanceState(outState)
    }
}

class ReviewsScreen : DiaryScreen("Мои отзывы") {
    override fun fill(content: LinearLayout, state: Bundle?) = with(content) {
        val reviews = diary.watchedMovies().filter { it.second.review.isNotBlank() }
        if (reviews.isEmpty()) addBlock(hint("Здесь появятся отзывы, которые ты оставишь после просмотра."))
        reviews.forEach { (movie, entry) ->
            addBlock(movieRow(movie, entry.review.take(54) + if (entry.review.length > 54) "…" else "") { host.show(EntryScreen(), movie) }, 8)
        }
    }
}

class EntryScreen : DiaryScreen("Моя запись") {
    override fun fill(content: LinearLayout, state: Bundle?) = with(content) {
        val entry = diary.entry(movie)
        addBlock(heading(movie.title))
        if (entry != null) {
            addBlock(hint("Оценка: ${entry.rating} из 5"), 8)
            addBlock(hint(DateFormat.getDateInstance(DateFormat.MEDIUM, Locale.forLanguageTag("ru")).format(Date(entry.updatedAt))), 4)
            addBlock(heading("Отзыв"), 20)
            addBlock(hint(entry.review.ifBlank { "Отзыв пока не написан." }), 8)
        }
        addBlock(button("Изменить запись", true) { host.show(LogScreen(), movie) }, 18)
    }
}

class StatsScreen : DiaryScreen("Итоги", 3) {
    override fun fill(content: LinearLayout, state: Bundle?) = with(content) {
        val watched = diary.watchedMovies()
        val average = if (watched.isEmpty()) "—" else String.format(Locale.forLanguageTag("ru"), "%.1f из 5", watched.map { it.second.rating }.average())
        val counts = listOf(
            "Просмотрено" to watched.size.toString(),
            "Хочу посмотреть" to diary.plannedMovies().size.toString(),
            "Написано отзывов" to watched.count { it.second.review.isNotBlank() }.toString(),
            "Средняя оценка" to average,
        )
        for ((label, value) in counts) {
            addBlock(column().apply {
                background = shape(surface)
                setPadding(dp(16), dp(12), dp(16), dp(12))
                addBlock(hint(label))
                addBlock(text(value, 25, accent, true), 4)
            }, 9)
        }
    }
}
