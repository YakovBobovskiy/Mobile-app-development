package ru.trainingdiary.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.*
import androidx.navigation.navArgument
import com.patrykandpatrick.vico.compose.cartesian.CartesianChartHost
import com.patrykandpatrick.vico.compose.cartesian.axis.rememberStart
import com.patrykandpatrick.vico.compose.cartesian.layer.rememberColumnCartesianLayer
import com.patrykandpatrick.vico.compose.cartesian.rememberCartesianChart
import com.patrykandpatrick.vico.core.cartesian.axis.VerticalAxis
import com.patrykandpatrick.vico.core.cartesian.data.CartesianChartModelProducer
import com.patrykandpatrick.vico.core.cartesian.data.columnSeries
import java.text.NumberFormat
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.launch

private val locale = Locale.forLanguageTag("ru-RU")
private val dateFormat = DateTimeFormatter.ofPattern("d MMM yyyy", locale)
private fun number(value: Double): String = NumberFormat.getNumberInstance(locale).format(value)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val colors = if (isSystemInDarkTheme()) darkColorScheme(
                primary = Color(0xFF99DCB5), background = Color(0xFF101813), surface = Color(0xFF17211B)
            ) else lightColorScheme(
                primary = Color(0xFF245E43), background = Color(0xFFF5F8F4), surface = Color(0xFFFDFEFC)
            )
            MaterialTheme(colorScheme = colors) { TrainingApp() }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TrainingApp(model: TrainingModel = viewModel()) {
    val state by model.journal.collectAsStateWithLifecycle()
    val nav = rememberNavController()
    val current by nav.currentBackStackEntryAsState()
    val route = current?.destination?.route
    val title = when (route) {
        "progress" -> "Прогресс"
        "edit/{id}" -> if (current?.arguments?.getLong("id") == 0L) "Новая запись" else "Редактирование"
        else -> "Дневник тренировок"
    }
    Scaffold(
        topBar = {
            TopAppBar(title = { Text(title) }, navigationIcon = {
                if (route != "journal") TextButton(onClick = { nav.popBackStack() }) { Text("Назад") }
            })
        },
    ) { padding ->
        NavHost(nav, startDestination = "journal", modifier = Modifier.padding(padding)) {
            composable("journal") {
                when (val journal = state) {
                    Journal.Loading -> Message("Загружаем журнал", loading = true)
                    Journal.Unavailable -> Message("Не получилось открыть журнал.", "Повторить", model::reload)
                    is Journal.Available -> JournalScreen(journal.entries,
                        add = { nav.navigate("edit/0") },
                        progress = { nav.navigate("progress") },
                        open = { nav.navigate("edit/$it") })
                }
            }
            composable("edit/{id}", arguments = listOf(navArgument("id") { type = NavType.LongType })) { entry ->
                val id = requireNotNull(entry.arguments).getLong("id")
                when (val journal = state) {
                    Journal.Loading -> Message("Загружаем запись", loading = true)
                    Journal.Unavailable -> Message("Не получилось открыть журнал.", "Повторить", model::reload)
                    is Journal.Available -> {
                        val exercise = journal.entries.firstOrNull { it.id == id }
                        if (id != 0L && exercise == null) Message("Эта запись уже удалена.", "В журнал", callback = { nav.popBackStack() })
                        else Editor(exercise, model) { nav.popBackStack() }
                    }
                }
            }
            composable("progress") {
                when (val journal = state) {
                    Journal.Loading -> Message("Загружаем прогресс", loading = true)
                    Journal.Unavailable -> Message("Не получилось открыть журнал.", "Повторить", model::reload)
                    is Journal.Available -> Progress(journal.entries) { nav.navigate("edit/0") }
                }
            }
        }
    }
}

@Composable
private fun Message(copy: String, action: String? = null, callback: () -> Unit = {}, loading: Boolean = false) {
    Column(Modifier.fillMaxSize().padding(28.dp), Arrangement.spacedBy(16.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
        if (loading) CircularProgressIndicator()
        Text(copy)
        if (action != null) Button(onClick = callback) { Text(action) }
    }
}

@Composable
private fun JournalScreen(entries: List<Exercise>, add: () -> Unit, progress: () -> Unit, open: (Long) -> Unit) {
    Column(Modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Журнал упражнений", style = MaterialTheme.typography.headlineSmall)
        Button(onClick = add, modifier = Modifier.fillMaxWidth()) { Text("Записать упражнение") }
        OutlinedButton(onClick = progress, modifier = Modifier.fillMaxWidth()) { Text("График прогресса") }
        if (entries.isEmpty()) {
            Text("Записей пока нет", style = MaterialTheme.typography.titleLarge)
            Text("Добавьте упражнение, количество подходов, повторений и вес.")
        } else {
            LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 16.dp)) {
                items(entries, key = { it.id }) { exercise ->
                    Card(onClick = { open(exercise.id) }, modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                            Text(exercise.name, style = MaterialTheme.typography.titleMedium)
                            Text(exercise.day.format(dateFormat), style = MaterialTheme.typography.bodySmall)
                            Text("${exercise.sets} × ${exercise.reps} по ${number(exercise.weight)} кг")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Editor(exercise: Exercise?, model: TrainingModel, done: () -> Unit) {
    var name by rememberSaveable { mutableStateOf(exercise?.name.orEmpty()) }
    var day by rememberSaveable { mutableStateOf(exercise?.day?.toString() ?: LocalDate.now().toString()) }
    var sets by rememberSaveable { mutableStateOf(exercise?.sets?.toString().orEmpty()) }
    var reps by rememberSaveable { mutableStateOf(exercise?.reps?.toString().orEmpty()) }
    var weight by rememberSaveable { mutableStateOf(exercise?.weight?.toString().orEmpty()) }
    var error by rememberSaveable { mutableStateOf<String?>(null) }
    var confirm by rememberSaveable { mutableStateOf(false) }
    var saving by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(20.dp), Arrangement.spacedBy(12.dp)) {
        Field("Название упражнения", name, { name = it; error = null })
        Field("Дата (ГГГГ-ММ-ДД)", day, { day = it; error = null })
        Field("Подходы", sets, { sets = it; error = null }, KeyboardType.Number)
        Field("Повторения за подход", reps, { reps = it; error = null }, KeyboardType.Number)
        Field("Вес, кг", weight, { weight = it; error = null }, KeyboardType.Decimal)
        error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        Button(enabled = !saving, modifier = Modifier.fillMaxWidth(), onClick = {
            val parsed = ExerciseDraft(name, day, sets, reps, weight).parse(exercise?.id ?: 0)
            val record = parsed.getOrElse { error = it.message; return@Button }
            saving = true
            scope.launch {
                if (model.save(record)) done() else error = "Не удалось сохранить запись. Попробуйте ещё раз."
                saving = false
            }
        }) { Text(if (saving) "Сохраняем…" else "Сохранить запись") }
        if (exercise != null) OutlinedButton(enabled = !saving, onClick = { confirm = true }) { Text("Удалить запись") }
    }

    if (confirm && exercise != null) AlertDialog(
        onDismissRequest = { confirm = false },
        title = { Text("Удалить запись?") },
        text = { Text(exercise.name) },
        dismissButton = { TextButton(onClick = { confirm = false }) { Text("Отмена") } },
        confirmButton = {
            TextButton(onClick = {
                confirm = false
                saving = true
                scope.launch {
                    if (model.remove(exercise.id)) done() else error = "Не удалось удалить запись. Попробуйте ещё раз."
                    saving = false
                }
            }) { Text("Удалить") }
        },
    )
}

@Composable
private fun Field(label: String, value: String, change: (String) -> Unit, keyboard: KeyboardType = KeyboardType.Text) {
    OutlinedTextField(value, change, label = { Text(label) }, modifier = Modifier.fillMaxWidth(), singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = keyboard))
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Progress(entries: List<Exercise>, add: () -> Unit) {
    if (entries.isEmpty()) {
        Message("Добавьте упражнение, чтобы увидеть прогресс.", "Новая запись", add)
        return
    }
    val names = entries.distinctBy { exerciseKey(it.name) }.map { it.name }.sortedBy { exerciseKey(it) }
    var chosen by rememberSaveable { mutableStateOf(names.first()) }
    var expanded by remember { mutableStateOf(false) }
    val current = names.firstOrNull { exerciseKey(it) == exerciseKey(chosen) } ?: names.first()
    val points = remember(entries, current) { progressFor(entries, current) }
    val producer = remember { CartesianChartModelProducer() }
    LaunchedEffect(points) { producer.runTransaction { columnSeries { series(points.map { it.volume }) } } }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp), Arrangement.spacedBy(14.dp)) {
        Text("Объём нагрузки по дням", style = MaterialTheme.typography.headlineSmall)
        Box {
            OutlinedButton(onClick = { expanded = true }) { Text(current) }
            DropdownMenu(expanded, { expanded = false }) {
                names.forEach { name -> DropdownMenuItem(text = { Text(name) }, onClick = { chosen = name; expanded = false }) }
            }
        }
        Text("Объём = подходы × повторения × вес, кг.")
        if (points.all { it.volume == 0.0 }) {
            Text("Для упражнения без отягощения объём равен 0 кг.")
        } else {
            CartesianChartHost(
                rememberCartesianChart(rememberColumnCartesianLayer(), startAxis = VerticalAxis.rememberStart()),
                producer, modifier = Modifier.fillMaxWidth().height(234.dp),
            )
        }
        if (points.size < 2) Text("Добавьте запись за другой день, чтобы сравнить нагрузку.")
        points.forEachIndexed { index, point ->
            ListItem(headlineContent = { Text(point.day.format(dateFormat)) },
                supportingContent = { Text("Столбец ${index + 1}") },
                trailingContent = { Text("${number(point.volume)} кг") })
        }
    }
}
